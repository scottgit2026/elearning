from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(channel='msedge', headless=True, args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    page.goto('http://localhost:64127', timeout=20000)
    page.wait_for_load_state('networkidle', timeout=20000)
    page.wait_for_timeout(2000)
    
    # Switch to resources
    page.evaluate("if (typeof App !== 'undefined') App.switchView('resources')")
    page.wait_for_timeout(1000)
    
    # Check cards
    cards = page.locator('.resource-category-card')
    print('Card count:', cards.count())
    first = cards.first
    
    # Check header
    header = first.locator('.resource-category-header')
    print('Header count:', header.count())
    if header.count() > 0:
        print('Header HTML:', header.first.inner_html()[:200])
        onclick = header.first.get_attribute('onclick')
        print('onclick:', onclick)
    
    # Try clicking via evaluate
    page.evaluate("document.querySelector('.resource-category-header').click()")
    page.wait_for_timeout(500)
    expanded = page.evaluate("document.querySelector('.resource-category-card').classList.contains('expanded')")
    print('Expanded after JS click:', expanded)
    
    # Try evaluate toggle directly
    page.evaluate("App.toggleResourceCategory(document.querySelector('.resource-category-card'))")
    page.wait_for_timeout(500)
    expanded2 = page.evaluate("document.querySelector('.resource-category-card').classList.contains('expanded')")
    print('Expanded after direct toggle:', expanded2)
    
    # Check if items are visible
    items = page.locator('.resource-item')
    print('Resource items visible:', items.count())
    
    # Check resources grid HTML snippet
    grid_html = page.evaluate("document.getElementById('resources-grid').innerHTML.substring(0, 500)")
    print('Grid HTML (first 500):', grid_html)
    
    page.screenshot(path='test_output/debug_resources.png', full_page=True)
    browser.close()