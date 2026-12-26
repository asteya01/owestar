"""Owestar sharper receipt reader, on a Modal GPU.

Deploy once:   pip install modal && modal setup && modal deploy owestar-server/modal/receipts.py
Costs money only while it works: the GPU (NVIDIA L4, about $0.74 an hour) starts when a receipt arrives and shuts itself down
about a minute later, so a quiet month costs about nothing. The server limits how many receipts each person may read.

The model is Qwen2.5-VL-7B-Instruct (Apache-2.0, so fine to use in a paid app). Do not swap in the 3B version: its licence is non-commercial.
Status: written against the Modal client API and syntax-checked, NOT yet run on a real Modal account. Run the one-time check at the bottom first.
"""
import io, json, re
import modal

MODEL = "Qwen/Qwen2.5-VL-7B-Instruct"
app = modal.App("owestar-receipts")
weights = modal.Volume.from_name("owestar-weights", create_if_missing=True)
image = (
    modal.Image.debian_slim(python_version="3.11")
    .pip_install("torch==2.5.1", "transformers==4.49.0", "accelerate==1.3.0", "qwen-vl-utils==0.0.10",
                 "pillow==11.1.0", "fastapi[standard]==0.115.8", "huggingface_hub==0.28.1")
    .env({"HF_HOME": "/weights/hf"})
)

with image.imports():   # only needed inside the cloud container
    from fastapi import Request

PROMPT = (
    "Read this receipt. Reply with JSON only, no other words, in exactly this shape: "
    '{"merchant": string, "kind": "restaurant"|"grocery"|"other", "currency": string symbol or code, '
    '"items": [{"name": string, "price": number}], "tax": number, "tip": number, "fees": number, "discount": number, "total": number}. '
    "Prices are plain decimals like 12.5. Use 0 when a charge is not on the receipt. If a line has a quantity, list it once with the line total. "
    "Do not invent items. If the image is not a receipt reply {\"items\": [], \"total\": 0}."
)


@app.cls(gpu="L4", image=image, volumes={"/weights": weights}, timeout=90,
         scaledown_window=60, max_containers=2)
class Reader:
    @modal.enter()
    def load(self):
        import torch
        from transformers import AutoProcessor, Qwen2_5_VLForConditionalGeneration
        self.model = Qwen2_5_VLForConditionalGeneration.from_pretrained(MODEL, torch_dtype=torch.bfloat16, device_map="auto")
        self.proc = AutoProcessor.from_pretrained(MODEL, min_pixels=256 * 28 * 28, max_pixels=1280 * 28 * 28)
        weights.commit()

    def read(self, jpeg: bytes) -> dict:
        from PIL import Image
        from qwen_vl_utils import process_vision_info
        img = Image.open(io.BytesIO(jpeg)).convert("RGB")
        msgs = [{"role": "user", "content": [{"type": "image", "image": img}, {"type": "text", "text": PROMPT}]}]
        text = self.proc.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True)
        imgs, _ = process_vision_info(msgs)
        inp = self.proc(text=[text], images=imgs, padding=True, return_tensors="pt").to(self.model.device)
        out = self.model.generate(**inp, max_new_tokens=900, do_sample=False)
        raw = self.proc.batch_decode(out[:, inp.input_ids.shape[1]:], skip_special_tokens=True)[0]
        m = re.search(r"\{.*\}", raw, re.S)
        try:
            return json.loads(m.group(0)) if m else {"items": [], "total": 0}
        except Exception:
            return {"items": [], "total": 0}

    # Only callers with Modal proxy-auth tokens (the Owestar server holds them as secrets) can reach this.
    # The server posts the raw picture (image/jpeg, png or webp) as the request body.
    @modal.fastapi_endpoint(method="POST", requires_proxy_auth=True)
    async def receipt(self, request: "Request"):
        jpeg = await request.body()
        if not (2000 < len(jpeg) < 3_000_000):
            return {"items": [], "total": 0, "error": "bad_size"}
        return self.read(jpeg)
