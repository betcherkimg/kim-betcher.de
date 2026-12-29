"""Year change with the real mobile UI, a simulated clock and local fixtures only."""
import json, shutil
from pathlib import Path
from urllib.parse import urlparse
scope={"__file__":str(Path(__file__).with_name("office-browser-flows.py"))}
source=Path(scope["__file__"]).read_text().split("with sync_playwright() as pw:")[0]
source=source.replace("xlsxLib};","xlsxLib,regularWeek,loadLeavePayrollSummary,payrollDocument,renderEarlyClose,ownMonthlyGoals,myTileHtml,contributionBreakdownFromGross,hourlyRateCents,minijobLimit,svNachweisRows};")
exec(compile(source,scope["__file__"],"exec"),scope)
expect=scope["expect"]

class December(scope['API']):
    def attach(self,context):
        super().attach(context)
        self.sent=False
        self.cut=[]
        context.route("**/identity6.js*", lambda route: route.fulfill(content_type="application/javascript",
            body=scope["CLERK"].replace("window.Clerk=","window.OfficeIdentity=")))
    def route(self,route):
        req=route.request
        path=urlparse(req.url).path
        if path in ('/calendar','/admin/leave-summary'):
            account=dict(year=2027,asOf='2027-02-15',annualEntitlement=1,annualProjected=1,entitlement=4,
                         remaining=4,projected=4,planningRemaining=4,taken=0,approved=0,reserved=0,
                         waitingEnd='2027-03-31',carried=3,carryover=[dict(year=2026,remaining=3)])
            if path=='/calendar':
                out=dict(month='2027-02',job=dict(start_date='2026-10-01',end_date='2027-02-15'),
                         patterns=[dict(id=1,valid_from='2026-11-01',weekdays=[1,3,5],created_at='2026-10-25 12:00:00')],
                         region='BW',accounts=[account],holidays=[],absences=[],plans=[],requests=[],work=[],history=[])
            else:
                out=dict(**account,workedDays=0,regularPatterns=[],averageWorkdaysPerWeek=3)
        elif path=='/regular-week':
            out=dict(week='2026-12-28',sendFrom='2026-12-30',active=True,days=[dict(date="2026-12-30",weekday=3,entries=[])],
                     slots=[],entries=[],unassigned=[],holidayMinutes=120,workMinutes=240,targetMinutes=240,
                     missingMinutes=0,stateHash="sample",confirmed=self.sent,overdue=[])
        elif path=='/regular-week/complete':
            assert req.post_data_json['week']=='2026-12-28'
            self.sent=True
            out=dict(success=True)
        elif path=='/month-cutoffs':
            if req.method=='POST':
                assert self.sent and req.post_data_json['month']=='2026-12'
                self.cut=[dict(month='2026-12',end_date=self.date)]
            out=self.cut
        else:
            return super().route(route)
        route.fulfill(content_type="application/json",body=json.dumps(out))

with scope['sync_playwright']() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which("chromium") or shutil.which("google-chrome"))
    for day in [29,30,31]:
        api=December()
        api.date=f'2026-12-{day}'
        context,page,errors=scope['page_for'](browser,api,390,api.date+'T10:00:00Z')
        page.set_default_timeout(5000)
        page.wait_for_load_state('networkidle')
        page.evaluate("""async()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());__t.showPage('zeiten');
            await __t.regularWeek.selectWeek("2026-12-28");__t.renderEarlyClose()}""")
        page.on('dialog',lambda dialog:dialog.accept())
        button=page.locator('#regularComplete')
        expect(button).to_be_visible()
        expect(page.locator('#earlyCloseBtn')).to_be_hidden()
        if day==29:
            expect(button).to_be_disabled()
            expect(page.locator('#regularStatus')).to_contain_text('Mittwoch')
        else:
            expect(button).to_be_enabled()
            button.click()
            expect(button).to_have_text('Abgesendet ✓')
            page.locator('#earlyCloseBtn').click()
            page.locator('#earlyCloseYes').click()
            expect(page.locator('#earlyCloseCard')).to_contain_text('Dezember ist abgeschlossen')
            assert api.cut
        for month in ['2026-12','2027-01','2027-02']:
            values=page.evaluate("""m=>{const t=__t,p={employerKv:true,employerRv:true,flatTax:true,insolvency:true,u1:true,u2:true};
               const c=t.contributionBreakdownFromGross(500,p,m,{});
               return [t.hourlyRateCents(m),t.minijobLimit(m),c.kv,c.insolvency,c.total,t.svNachweisRows(c,p,m)[0][1]]}""",month)
            assert values==([1390,603,65,.75,155.85,'Krankenversicherung – Pauschalbeitrag (13 %)'] if month=='2026-12'
                            else [1460,633,87.5,.60,178.20,'Krankenversicherung – Pauschalbeitrag (17,5 %)']),values
        assert not errors,errors
        print(api.date,'OK')
        context.close()
    context,page,errors=scope['page_for'](browser,December(),390,"2027-02-08T10:00:00Z")
    page.wait_for_load_state('networkidle')
    result=page.evaluate("""()=>{
        __t.state.regularGoalsByMonth={'2027-02':{appointments:23,cutAppointments:29,
            partialGoalMinutes:840,baseMinutes:840,holidayMinutes:0}};
        return [__t.ownMonthlyGoals(),__t.myTileHtml("monat")];
    }""")
    assert result[0]==dict(goalHours=14,goalAppointments=23,cutAppointments=29)
    assert '0/29' in result[1] and not errors,errors
    print('Anteiliges Monatsziel OK')
    context.close()
    for width in [390,1440]:
        context,page,errors=scope['page_for'](browser,December(),width,"2027-02-01T10:00:00Z")
        page.set_default_timeout(4000)
        page.wait_for_load_state('networkidle')
        page.evaluate("""()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());__t.showPage('kalender')}""")
        account=page.locator('#calendarAccount')
        expect(account.locator('.vacation-balance-main strong')).to_have_text('4 Tage')
        expect(account).to_contain_text('1 Tag plus 3')
        expect(account).to_contain_text('Bis 15.02.2027 planbar')
        expect(account).not_to_contain_text('Wartezeit bis')
        page.locator('[data-cal-date="2027-02-17"]').click()
        expect(page.locator('#calendarDayDetails')).not_to_contain_text('Regeltag · 2 h')
        if width==1440:
            result=page.evaluate("""async()=>{
                const t=__t,s=t.state;
                s.role="boss";s.selectedUserId="sasi";s.employees=[{clerk_user_id:"sasi",display_name:"Test"}];
                s.employeeProfiles.sasi={start_date:'2026-10-01',end_date:'2027-02-15'};
                document.getElementById("payrollMonth").value="2027-02";
                await t.loadLeavePayrollSummary();
                return t.payrollDocument()?.vacation;
            }""")
            assert result and result["remaining"]==4 and result["carried"]==3,result
            expect(page.locator('#vacationRemaining')).to_have_text('4 Tage')
            expect(page.locator('#vacationCalcNote')).to_contain_text('3 Tage aus Vorjahren')
        assert not errors,errors
        print(width,'Teilurlaub OK')
        context.close()
    browser.close()
    scope['server'].shutdown()
