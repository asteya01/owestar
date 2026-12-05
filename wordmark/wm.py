import sys, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
def outline(fontfile, text):
    tt=TTFont(fontfile); data=open(fontfile,'rb').read()
    # harfbuzz needs sfnt; decompress woff2 via fontTools
    import io; buf=io.BytesIO(); tt.flavor=None; tt.save(buf); data=buf.getvalue(); tt=TTFont(io.BytesIO(data))
    face=hb.Face(data); font=hb.Font(face); b=hb.Buffer(); b.add_str(text); b.guess_segment_properties(); hb.shape(font,b,{"kern":True,"liga":True})
    gs=tt.getGlyphSet(); order=tt.getGlyphOrder(); upm=tt['head'].unitsPerEm
    pen=SVGPathPen(gs); bp=BoundsPen(gs); x=0
    for info,pos in zip(b.glyph_infos,b.glyph_positions):
        g=order[info.codepoint]
        t=(1,0,0,-1,x+pos.x_offset,-pos.y_offset)
        gs[g].draw(TransformPen(pen,t)); gs[g].draw(TransformPen(bp,t)); x+=pos.x_advance
    return pen.getCommands(), bp.bounds, upm
if __name__=='__main__':
    d,bb,upm=outline(sys.argv[1],sys.argv[2]); print(bb,upm)
