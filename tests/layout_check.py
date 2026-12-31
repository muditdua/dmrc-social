"""Route card layout check. Needs Python Playwright.
   npm run build && npx next start -p 3140   then   python3 tests/layout_check.py"""
from playwright.sync_api import sync_playwright

MEASURE = """()=>{const head=document.querySelector('[data-fixed]');
const r=e=>{const b=e.getBoundingClientRect();return[+b.top.toFixed(1),+b.height.toFixed(1)]};
const fares=document.querySelector('[data-fares]');
return{card:r(head.parentElement),fares:r(fares),chip:r(document.querySelector('[data-avoid] button')),
badgeTops:new Set([...fares.children].slice(0,3).map(e=>e.getBoundingClientRect().top)).size}}"""
INFO, CHIP = '[aria-label="Fare rules"]', '[data-avoid] button:has-text("Avoid crowded")'
TIP = "document.querySelector('.fare-tip').dataset.open"

failures = 0
with sync_playwright() as p:
    browser = p.chromium.launch()
    for width, height in [(1280, 800), (919, 770), (390, 844)]:
        page = browser.new_page(viewport={"width": width, "height": height})
        page.goto("http://localhost:3140?from=rohini&to=barakhamba-road")
        page.wait_for_selector("[data-fixed]")
        page.wait_for_timeout(1500)
        before = page.evaluate(MEASURE)
        def check(action):
            global failures
            page.wait_for_timeout(600)
            after = page.evaluate(MEASURE)
            for key in ("card", "fares", "chip"):
                ok = after[key] == before[key] and after["badgeTops"] == 1
                failures += not ok
                print(f"{width}x{height} {action:22} {key:5} top {before[key][0]} -> {after[key][0]}  height {before[key][1]} -> {after[key][1]}  {'PASS' if ok else 'FAIL'}")
        walks = '[data-avoid] button:has-text("Avoid long walks")'
        for action, selector in [("avoid on", CHIP), ("avoid off", CHIP), ("walks on", walks), ("walks off", walks), ("info open", INFO), ("info close", INFO)]:
            page.click(selector)
            check(action)
        for theme in ("neo-metro", "minimal-native", "baseline", "frosted-glass"):
            page.click('[aria-label=Settings]')
            page.click('[role=dialog] button:text-is("Themes")')
            page.click(f'[data-theme-card={theme}]')
            page.screenshot(path=f"/tmp/themes-{width}.png")
            page.keyboard.press("Escape")
            check(f"theme {theme}")
            page.screenshot(path=f"/tmp/{theme}-{width}.png")
        # Dismissal: second tap (above), outside click, Esc. None may clear the route.
        page.mouse.move(0, 0)
        for name, dismiss in [("outside", lambda: page.click("h2")), ("esc", lambda: page.keyboard.press("Escape"))]:
            page.click(INFO)
            opened = page.evaluate(TIP)
            page.mouse.move(0, 0)
            dismiss()
            page.wait_for_timeout(300)
            ok = opened == "true" and page.evaluate(TIP) == "false" and page.locator("[data-fixed]").count() == 1
            failures += not ok
            print(f"{width}x{height} dismiss by {name}: {'PASS' if ok else 'FAIL'}")
        page.click(INFO)
        page.wait_for_timeout(400)
        page.screenshot(path=f"/tmp/layout-{width}.png")
        page.close()
    browser.close()
print("failures:", failures)
raise SystemExit(1 if failures else 0)
