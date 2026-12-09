import json
P=json.load(open('paths.json'))
# mark bbox 510..1041 x 156..555 ; full logo bbox 304..1240 x 156..755
def grad(id='g'):
    return f'<linearGradient id="{id}" gradientUnits="userSpaceOnUse" x1="510" y1="156" x2="1041" y2="555"><stop offset="0.12" stop-color="#8A55FC"/><stop offset="0.9" stop-color="#4DA8FE"/></linearGradient>'
full=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 1024"><rect width="1536" height="1024" fill="#050611"/><defs>{grad()}</defs><path fill="url(#g)" d="{P['star']}"/><path fill="url(#g)" d="{P['ring']}"/><path fill="#fff" fill-rule="evenodd" d="{P['word']}"/></svg>'''
open('full-test.svg','w').write(full)
