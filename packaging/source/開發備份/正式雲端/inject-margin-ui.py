"""Apply UI-only margin fragment to existing holders.html; idempotent."""
from pathlib import Path
p=Path("worker/holders.html")
s=p.read_text()
if 'id="marginPanel"' not in s:
    css=Path("worker/margin-panel.css").read_text()
    html=Path("worker/margin-panel.html").read_text()
    js=Path("worker/margin-panel.js").read_text()
    anchor='  <h3>模擬持倉</h3>'
    if anchor not in s:
        raise SystemExit("Find actual holder positions heading to insert margin HTML before it; no changes made.")
    s=s.replace("</style>",css+"\n</style>",1).replace(anchor,html+"\n"+anchor,1)
    # Main holders page has one script. Add the wrapper after original functions.
    end=s.rfind("</script>")
    if end < 0:
        raise SystemExit("Missing script closing tag; no changes made.")
    s=s[:end]+js+"\n"+s[end:]
    p.write_text(s)
