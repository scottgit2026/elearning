"""
测试 Playwright 是否可以连接到已安装的浏览器
"""

try:
    from playwright.sync_api import sync_playwright
    print("✓ Playwright 导入成功")
    
    with sync_playwright() as p:
        print("✓ sync_playwright 启动成功")
        
        # 尝试列出所有浏览器
        print(f"可用浏览器: chromium={p.chromium}, firefox={p.firefox}, webkit={p.webkit}")
        
        # 尝试启动，看看浏览器是否已经安装
        try:
            browser = p.chromium.launch(headless=True)
            print("✓ Chromium 启动成功")
            browser.close()
            print("✓ 浏览器关闭成功")
        except Exception as e:
            print(f"✗ Chromium 启动失败: {e}")
            
except Exception as e:
    print(f"✗ 导入失败: {e}")
