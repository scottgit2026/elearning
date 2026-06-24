"""
冒险岛英语学习系统 — 完整调试测试脚本
测试：学生端、家长端、PWA、JS错误、DOM元素
"""
from playwright.sync_api import sync_playwright
import sys
import os

RESULTS = []
ERRORS = []

def log(msg, level="INFO"):
    prefix = {"INFO": "  ", "PASS": "✅", "FAIL": "❌", "WARN": "⚠️"}
    print(f"{prefix.get(level, '  ')} {msg}")
    if level == "FAIL":
        ERRORS.append(msg)
    RESULTS.append((level, msg))

def test_student_page(page):
    """测试学生端 index.html"""
    print("\n" + "="*60)
    print("📚 学生端测试 (index.html)")
    print("="*60)

    page.goto('http://localhost:8765/index.html')
    page.wait_for_load_state('networkidle')
    page.wait_for_timeout(2000)

    # 检查标题
    title = page.title()
    if "英语" in title or "冒险" in title:
        log(f"页面标题: {title}", "PASS")
    else:
        log(f"页面标题异常: {title}", "FAIL")

    # 检查 Sparky 吉祥物
    sparky = page.locator('#sparky-avatar, .sparky-avatar, [class*="sparky"]').first
    if sparky.count() > 0:
        log("Sparky 吉祥物存在", "PASS")
    else:
        log("Sparky 吉祥物不存在", "WARN")

    # 检查导航栏
    nav = page.locator('.nav-bar, .bottom-nav, nav').first
    if nav.count() > 0:
        log("导航栏存在", "PASS")
    else:
        log("导航栏不存在", "WARN")

    # 检查地图网格
    map_grid = page.locator('#map-grid')
    if map_grid.count() > 0:
        log("地图网格存在", "PASS")
        nodes = page.locator('.map-node')
        count = nodes.count()
        log(f"地图节点数: {count}", "PASS" if count > 0 else "FAIL")
    else:
        log("地图网格不存在", "FAIL")

    # 检查控制台错误
    console_errors = []
    page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
    page.reload()
    page.wait_for_load_state('networkidle')
    page.wait_for_timeout(2000)

    js_errors = [e for e in console_errors if 'error' in e.lower() or 'failed' in e.lower()]
    if not js_errors:
        log("无JS运行时错误", "PASS")
    else:
        for err in js_errors[:5]:
            log(f"JS错误: {err[:120]}", "FAIL")

    # 检查关键DOM元素
    key_elements = [
        ('#sparky-text', 'Sparky气泡'),
        ('#coin-display', '金币显示'),
        ('.map-node', '地图节点'),
        ('.resonance-dot', '共鸣点'),
    ]
    for selector, name in key_elements:
        el = page.locator(selector).first
        if el.count() > 0:
            log(f"元素 '{name}' ({selector}) 存在", "PASS")
        else:
            log(f"元素 '{name}' ({selector}) 缺失", "WARN")

    # 截屏
    page.screenshot(path='d:/3/En/test_output/student_page.png', full_page=True)
    log("学生端截图已保存", "INFO")


def test_parent_page(page):
    """测试家长端 parent.html"""
    print("\n" + "="*60)
    print("👨‍👩‍👧 家长端测试 (parent.html)")
    print("="*60)

    page.goto('http://localhost:8765/parent.html')
    page.wait_for_load_state('networkidle')
    page.wait_for_timeout(2000)

    # 检查标题
    title = page.title()
    if "家长" in title or "监护" in title:
        log(f"页面标题: {title}", "PASS")
    else:
        log(f"页面标题异常: {title}", "WARN")

    # 检查Tab导航
    tabs = page.locator('.tab-btn')
    tab_count = tabs.count()
    log(f"Tab数量: {tab_count}", "PASS" if tab_count >= 5 else "FAIL")

    # 检查雷达图
    radar = page.locator('#parentRadarSvg')
    if radar.count() > 0:
        log("雷达图SVG存在", "PASS")
    else:
        log("雷达图SVG缺失", "FAIL")

    # 检查动态警报容器
    alert_container = page.locator('#dynamicAlerts')
    if alert_container.count() > 0:
        log("动态警报容器存在", "PASS")
    else:
        log("动态警报容器缺失", "FAIL")

    # 检查预警中心Tab
    alert_tab = page.locator('#tab-alert')
    if alert_tab.count() > 0:
        log("预警中心Tab存在", "PASS")
    else:
        log("预警中心Tab缺失", "FAIL")

    # 切换Tab测试
    try:
        profile_tab = page.locator('[data-tab="profile"]')
        if profile_tab.count() > 0:
            profile_tab.click()
            page.wait_for_timeout(500)
            profile_content = page.locator('#tab-profile')
            if profile_content.count() > 0:
                is_visible = profile_content.is_visible()
                log(f"Tab切换(profile): {'可见' if is_visible else '不可见'}", "PASS" if is_visible else "FAIL")

        alert_tab_btn = page.locator('[data-tab="alert"]')
        if alert_tab_btn.count() > 0:
            alert_tab_btn.click()
            page.wait_for_timeout(500)
            log("Tab切换(alert)成功", "PASS")
    except Exception as e:
        log(f"Tab切换失败: {e}", "FAIL")

    # 截屏
    page.screenshot(path='d:/3/En/test_output/parent_page.png', full_page=True)
    log("家长端截图已保存", "INFO")


def test_pwa(page):
    """测试PWA/Service Worker"""
    print("\n" + "="*60)
    print("📱 PWA / Service Worker 测试")
    print("="*60)

    page.goto('http://localhost:8765/index.html')
    page.wait_for_load_state('networkidle')
    page.wait_for_timeout(2000)

    # 检查 manifest
    manifest = page.locator('link[rel="manifest"]')
    if manifest.count() > 0:
        log("manifest.json 引用存在", "PASS")
    else:
        log("manifest.json 引用缺失", "FAIL")

    # 检查 Service Worker 注册（通过JS）
    try:
        sw_info = page.evaluate("""
            return new Promise((resolve) => {
                if ('serviceWorker' in navigator) {
                    navigator.serviceWorker.getRegistrations().then(regs => {
                        resolve({ supported: true, count: regs.length });
                    });
                } else {
                    resolve({ supported: false, count: 0 });
                }
            });
        """)
        if sw_info.get('supported'):
            log(f"Service Worker 支持, 注册数: {sw_info.get('count', 0)}", "PASS")
        else:
            log("Service Worker 不支持 (HTTP环境可能不支持)", "WARN")
    except Exception as e:
        log(f"SW检查失败: {e}", "WARN")


def test_js_modules(page):
    """测试JS模块加载"""
    print("\n" + "="*60)
    print("🔧 JS模块加载测试")
    print("="*60)

    page.goto('http://localhost:8765/index.html')
    page.wait_for_load_state('networkidle')
    page.wait_for_timeout(3000)

    modules = page.evaluate("""
        var results = {};
        // 检查全局对象
        results.App = typeof App !== 'undefined';
        results.AppEngine = typeof AppEngine !== 'undefined';
        results.DeepAchievement = typeof DeepAchievement !== 'undefined';
        results.MultiVersionAI = typeof MultiVersionAI !== 'undefined';
        results.ChildProfileAI = typeof ChildProfileAI !== 'undefined';
        results.RecommendationEngine = typeof RecommendationEngine !== 'undefined';
        results.DiagnosticEngine = typeof DiagnosticEngine !== 'undefined';
        results.WrongAnswerTracker = typeof WrongAnswerTracker !== 'undefined';
        results.WrongGarden = typeof WrongGarden !== 'undefined';
        results.SpeechEngine = typeof SpeechEngine !== 'undefined';

        // 检查函数
        results.getUserProfile = typeof getUserProfile === 'function';
        results.getMaps = typeof getMaps === 'function';
        results.getLearningHistory = typeof getLearningHistory === 'function';
        results.loadData = typeof loadData === 'function';
        results.saveData = typeof saveData === 'function';

        return results;
    """)

    for name, exists in modules.items():
        if exists:
            log(f"模块 '{name}' 已加载", "PASS")
        else:
            log(f"模块 '{name}' 未加载", "FAIL")

    # 截屏
    page.screenshot(path='d:/3/En/test_output/js_modules.png', full_page=True)


def main():
    os.makedirs('d:/3/En/test_output', exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={'width': 480, 'height': 860},
            user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        )
        page = context.new_page()

        # 收集控制台错误
        page.on("console", lambda msg: None)  # 静默

        try:
            test_student_page(page)
            test_parent_page(page)
            test_pwa(page)
            test_js_modules(page)
        except Exception as e:
            log(f"测试异常: {e}", "FAIL")

        browser.close()

    # 汇总
    print("\n" + "="*60)
    print("📊 测试汇总")
    print("="*60)
    total = len(RESULTS)
    passes = sum(1 for r in RESULTS if r[0] == "PASS")
    fails = sum(1 for r in RESULTS if r[0] == "FAIL")
    warns = sum(1 for r in RESULTS if r[0] == "WARN")
    print(f"  总计: {total} | 通过: {passes} | 警告: {warns} | 失败: {fails}")

    if fails > 0:
        print(f"\n❌ 发现 {fails} 个失败项:")
        for err in ERRORS:
            print(f"   - {err}")
        sys.exit(1)
    else:
        print("\n✅ 所有测试通过！系统可部署。")
        sys.exit(0)

if __name__ == '__main__':
    main()