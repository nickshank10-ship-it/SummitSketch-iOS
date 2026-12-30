from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch()
 # Match the iOS smoke-test route with real mobile touch events. Retain the
 # exact navigation nodes between renders so WKWebView can keep their identity.
 touch=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
 touch.set_default_timeout(5000)
 touch_errors=[]
 touch.on('pageerror',lambda e: touch_errors.append(str(e)))
 touch.goto(Path('App/index.html').resolve().as_uri())
 touch.get_by_role('heading',name='Building dimensions',exact=True).wait_for()
 touch.evaluate("window.originalNav = Array.from(document.querySelectorAll('nav button'))")
 for tab,heading in [('Capture','Walk the perimeter'),('Compare','Satellite cross-check'),('Report','Exterior elevations'),('Model','Building dimensions')]:
  touch.get_by_role('button',name=tab,exact=True).tap()
  touch.get_by_text(heading,exact=True).wait_for()
  assert touch.evaluate("originalNav.every((button,i)=>document.querySelectorAll('nav button')[i]===button)")
  assert touch.locator('nav button[aria-current=page]').count()==1
  assert touch.locator('nav button[aria-current=page]').inner_text()==tab
 touch.get_by_role('button',name='Plans',exact=True).tap()
 touch.get_by_role('heading',name='Monthly plans',exact=True).wait_for()
 assert touch.locator('nav button[aria-current=page]').count()==0
 assert not touch_errors,touch_errors
 touch.close()
 print('Touch navigation, expected headings and stable accessibility controls passed')
 p=b.new_page(viewport={'width':390,'height':844})
 p.set_default_timeout(2500)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.goto(Path('App/index.html').resolve().as_uri())
 p.wait_for_selector('#model')
 p.screenshot(path='/tmp/model.png')
 for t in ['Report','Plans','Capture','Compare']:
  p.get_by_role('button',name=t,exact=True).click()
  assert p.evaluate('document.body.scrollWidth')<=390
 p.locator('input[type=file]').set_input_files('/tmp/model.png')
 p.wait_for_selector('#trace')
 p.locator('input[type=number]').fill('10')
 for x,y in [(10,15),(60,15),(20,40),(260,40),(260,200),(20,200)]:p.locator('#trace').click(position={'x':x,'y':y})
 p.get_by_text('Apply',exact=True).click()
 assert 'Within 5%' in p.inner_text('body')
 p.wait_for_function("document.body.dataset.saved==='yes'")
 p.reload()
 p.wait_for_function("document.body.dataset.loaded==='yes'")
 p.get_by_text('Report',exact=True).click()
 print(p.inner_text('body'),errors,flush=True)
 p.wait_for_selector('text=Within 5%')
 assert not errors, errors
 print('Mobile UI, synthetic scale trace and persistence passed')
 p.get_by_role('button',name='Capture',exact=True).click()
 p.locator('input[type=file]').first.set_input_files('/tmp/model.png')
 p.wait_for_selector('.shot')
 p.get_by_role('button',name='Model',exact=True).click()
 p.get_by_label('Calibration').select_option(index=1)
 p.get_by_label('Reference width').fill('8')
 p.get_by_label('Reference height').fill('6')
 for x,y in [(50,50),(150,50),(150,125),(50,125),(50,100),(250,100)]:
  p.locator('#trace').click(position={'x':x,'y':y})
 p.get_by_text('Apply',exact=True).click()
 assert abs(float(p.get_by_label('Front width · ft').input_value())-16)<.1
 p.get_by_role('button',name='Report',exact=True).click()
 assert 'perspective corrected' in p.inner_text('body')
 assert not errors,errors
 assert p.locator('.roofplan polygon').count()==2
 assert p.locator('.roofplan tbody tr').count()==2
 assert p.evaluate('document.body.scrollWidth')<=390
 p.emulate_media(media='print')
 assert p.locator('.roofplan').is_visible()
 assert p.locator('.roofplan svg').bounding_box()['height']>0
 print('Roof plan and facet table available in screen and print layouts')
 assert p.locator('.elevations svg').count()==4
 p.emulate_media(media='screen')
 p.get_by_role('button',name='Model',exact=True).click()
 p.locator('#destWall').select_option('0')
 p.get_by_role('button',name='Assign area',exact=True).click()
 assert float(p.get_by_label('Front openings · ft²').input_value())==135
 assert float(p.get_by_label('Unassigned openings · ft²').input_value())==0
 p.get_by_role('button',name='Report',exact=True).click()
 assert p.locator('.wallcard').count()==4
 assert 'Net pending' not in p.inner_text('body')
 assert not errors,errors
 p.wait_for_function("document.body.dataset.saved==='yes'")
 p.reload()
 p.wait_for_function("document.body.dataset.loaded==='yes'")
 assert p.evaluate("Object.keys(photos).sort()")==['0','8']
 p.get_by_text('New project',exact=True).click()
 p.get_by_role('button',name='Clear current draft & start').click()
 p.wait_for_function("document.body.dataset.saved==='yes'")
 p.reload()
 p.wait_for_function("document.body.dataset.loaded==='yes'")
 assert p.evaluate("Object.keys(photos).length===0 && job.demo===false")
 assert p.evaluate("""new Promise(resolve=>{
   const r=db.transaction('draft').objectStore('draft').getAllKeys()
   r.onsuccess=()=>resolve(r.result)
 })""")==[1]
 assert not errors,errors
