"""Archive with delayed responses, real Office UI and synthetic calls. No live requests."""
from pathlib import Path
import shutil

scope = {"__file__": str(Path(__file__).with_name("office-browser-flows.py"))}
source = Path(scope["__file__"]).read_text().split("with sync_playwright() as pw:")[0]
source = source.replace("xlsxLib};", "xlsxLib,renderAdminCalls,finishAdminCall};")
exec(compile(source, scope["__file__"], "exec"), scope)
expect = scope["expect"]

class ArchiveAPI(scope["API"]):
    def attach(self, context):
        super().attach(context)
        context.route("**/identity6.js*", lambda route: route.fulfill(
            content_type="application/javascript",
            body=scope["CLERK"].replace("window.Clerk=", "window.OfficeIdentity=")))

setup = """() => {
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  const {state,showPage,renderAdminCalls}=__t;
  state.role='boss';
  document.body.dataset.officeRole='boss';
  document.querySelectorAll('[data-role=boss]').forEach(n=>n.hidden=false);
  const call = (id,name) => ({id,customer_name:name+', Lea',attempts:2,attempt_log:[],
    status:'R_TA_mT',topics:['zuteilung'],protocol:'Notiz '+id,phones:['123'],bad_phones:[],
    closed_at:'2026-12-28 09:00:00',archived_at:null});
  const all=[call(3,'Baum'),call(2,'Apfel'),call(1,'Birne'),
    {...call(4,'Kiwi'),status:'R_TA_kK',kk_state:'archived',kk_archived_at:'2026-12-27 12:00:00'}];
  state.adminCalls={returned:all.slice(0,3),open:[],kk:[all[3]],archived:Array.from({length:600},(_,i)=>
     ({...call(1000-i,'Test'),archived_at:'2026-12-01 10:00:00'}))};
  state.callsLoaded=true;
  showPage('telefon');
  state.adminExpanded=new Set(['1','2','3']);
  renderAdminCalls();
  const original=window.fetch;
  window.writes=[];window.reads=[];window.respond={};
  window.fetch=(url,options)=>{
    const m=String(url).match(/admin\\/calls\\/(\\d+)\\/(archive|kk-done)$/);
    if(!m){
      if(/admin\\/(calls|contact-history|pool)/.test(url))reads.push(String(url));
      return original(url,options);
    }
    const id=Number(m[1]);
    writes.push(id);
    return new Promise(resolve=>respond[id]=ok=>{
      const contact={...all.find(c=>c.id===id),kk_state:null,archived_at:'2026-12-29 08:00:00'};
      const history={id:id+500,source:'call',source_id:id,contact,event:'updated',recorded_at:contact.archived_at};
      resolve(new Response(JSON.stringify(ok?{success:true,history}:{error:'Testfehler'}),{status:ok?200:400}));
    });
  };
}"""

with scope["sync_playwright"]() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which("chromium") or shutil.which("google-chrome"))
    for width in [1366,390]:
        context,page,errors=scope["page_for"](browser,ArchiveAPI(),width,"2026-10-27T09:00:00Z")
        page.set_default_timeout(6000)
        dialogs=[]
        page.on("dialog",lambda d: (dialogs.append(d.message), d.accept()))
        page.wait_for_function("__t.state.callsLoaded")
        page.wait_for_load_state("networkidle")
        page.evaluate(setup)
        returned=page.locator("#callReturnedList")
        archive=page.locator("#callArchiveList")
        def done(i):
            return returned.locator(f'[data-id="{i}"][data-call-admin=archive]')
        sentinel=archive.locator("[data-acall]").first.element_handle()
        other=done(1).element_handle()
        elapsed=done(2).evaluate("""b=>{let start=performance.now();b.click();return performance.now()-start}""")
        expect(done(2)).to_have_count(0)
        page.evaluate("()=>{__t.finishAdminCall('2','returned')}")
        done(3).click()
        expect(done(3)).to_have_count(0)
        page.wait_for_function("writes.length===2")
        assert page.evaluate("writes")==[2,3]
        page.evaluate("respond[3](true)")
        expect(archive.locator('[data-acall="3"]')).to_have_count(1)
        page.evaluate("respond[2](false)")
        expect(done(2)).to_be_visible()
        assert 'Testfehler' in dialogs[-1]
        assert other.evaluate("e=>e.isConnected") and sentinel.evaluate("e=>e.isConnected")
        assert page.evaluate("__t.state.adminCalls.returned.map(c=>c.id)")==[2,1]
        assert not page.evaluate("reads"),page.evaluate("reads")
        page.locator("#callSearchLast").fill("Apfel")
        done(2).click()
        expect(returned).to_contain_text("Kein Treffer")
        page.wait_for_function("writes.length===3")
        page.evaluate("respond[2](true)")
        expect(page.locator("#callSearchResult")).to_contain_text("1 × Abgeschlossen")
        page.evaluate("__t.showPage('kundenarchiv')")
        archive.locator('[data-acall="2"] [data-acall-toggle]').click()
        expect(archive.locator('[data-acall="2"] .contact-history')).to_contain_text("Notiz 2")
        page.locator('#callKkList [data-acall-toggle]').click()
        page.locator('#callKkList [data-kk=done]').click()
        expect(page.locator('#callKkList [data-acall]')).to_have_count(0)
        page.wait_for_function("writes.length===4")
        page.evaluate("respond[4](true)")
        expect(archive.locator('[data-acall="4"]')).to_have_count(1)
        assert not page.evaluate("reads"),page.evaluate("reads")
        assert page.evaluate("writes")==[2,3,2,4]
        assert not errors,errors
        print(width,"px, click handler ms",round(elapsed,2),"no list reload")
        context.close()
    browser.close()
