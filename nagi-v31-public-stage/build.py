import json,pathlib,shutil
p=pathlib.Path('.');out=p/'dist';shutil.rmtree(out,ignore_errors=True);(out/'server').mkdir(parents=True);(out/'.openai').mkdir()
shutil.copy(p/'.openai/hosting.json',out/'.openai/hosting.json')
shutil.copytree(p/'drizzle',out/'drizzle')
(out/'server/index.js').write_text('const PAGE='+json.dumps((p/'worker/page.html').read_text(),ensure_ascii=False)+';\nconst HOLDERS_PAGE='+json.dumps((p/'worker/holders.html').read_text(),ensure_ascii=False)+';\n'+(p/'worker/holders.mjs').read_text()+'\n'+(p/'worker/paper.mjs').read_text()+'\n'+(p/'worker/paper-credit.mjs').read_text()+'\n'+(p/'worker/paper-margin.mjs').read_text()+'\n'+(p/'worker/daytrade.mjs').read_text()+'\n'+(p/'worker/recognition.mjs').read_text()+'\n'+(p/'worker/feed.mjs').read_text()+'\n'+(p/'worker/handler.mjs').read_text())
