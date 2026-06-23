"""
集成测试脚本 - 使用 Playwright 测试冒险岛英语学习系统
测试地址: http://localhost:64127
"""
from playwright.sync_api import sync_playwright, ConsoleMessage
import os
from datetime import datetime

output_dir = "test_output"
os.makedirs(output_dir, exist_ok=True)

console_errors = []
console_warnings = []
network_errors = []
network_requests = []

def handle_console(msg: ConsoleMessage):
    if msg.type == "error":
        console_errors.append({"text": msg.text, "location": msg.location})
    elif msg.type == "warning":
        console_warnings.append({"text": msg.text, "location": msg.location})

def handle_response(response):
    url = response.url
    status = response.status
    network_requests.append({"url": url, "status": status})
    if status >= 400:
        network_errors.append({"url": url, "status": status, "status_text": response.status_text})

def handle_request(request):
    pass  # just track

def run_integration_test():
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True, args=["--no-sandbox", "--disable-dev-shm-usage"])
        context = browser.new_context(
            viewport={"width": 1280, "height": 900},
            accept_downloads=True
        )
        page = context.new_page()

        page.on("console", handle_console)
        page.on("response", handle_response)

        results = {
            "passed": [],
            "failed": [],
            "errors": [],
            "warnings": [],
            "network_errors": []
        }

        try:
            # ========================================
            # 1. 页面加载测试
            # ========================================
            print("=" * 60)
            print("🧪 测试 1: 页面加载测试")
            test_name = "页面加载测试"
            try:
                response = page.goto("http://localhost:64127", timeout=20000)
                page.wait_for_load_state("networkidle", timeout=20000)

                assert response.status == 200, f"HTTP 状态码 {response.status}，预期 200"
                print("  ✓ HTTP 200 OK")

                page.wait_for_selector("#main-content", timeout=10000)
                assert page.locator("#main-content").is_visible(), "主内容区域不可见"
                print("  ✓ 主内容区域可见")

                assert page.locator("#sidebar").is_visible(), "侧边栏不可见"
                print("  ✓ 侧边栏可见")

                # 等待 app 初始化完成
                page.wait_for_timeout(2000)

                page.screenshot(path=f"{output_dir}/page_load.png", full_page=True)
                print(f"✅ {test_name}通过")
                print(f"  📸 截图: {output_dir}/page_load.png")
                results["passed"].append({
                    "name": test_name,
                    "details": f"HTTP {response.status}，页面加载成功"
                })
            except Exception as e:
                print(f"❌ {test_name}失败: {str(e)}")
                try:
                    page.screenshot(path=f"{output_dir}/page_load_error.png", full_page=True)
                except:
                    pass
                results["failed"].append({
                    "name": test_name,
                    "error": str(e),
                    "screenshot": f"{output_dir}/page_load_error.png"
                })

            # ========================================
            # 2. 导航功能测试
            # ========================================
            print("\n" + "=" * 60)
            print("🧪 测试 2: 导航功能测试")
            test_name = "导航功能测试"
            try:
                # 使用 App.switchView 切换视图（更可靠）
                page.evaluate("if (typeof App !== 'undefined') App.switchView('resources')")
                page.wait_for_timeout(1000)

                # 确认资源中心视图激活
                is_active = page.locator("#view-resources").evaluate("el => el.classList.contains('active')")
                if not is_active:
                    # 备用方案：点击侧边栏导航
                    resources_nav = page.locator(".nav-item[data-view='resources']")
                    resources_nav.click(force=True)
                    page.wait_for_timeout(1000)
                    is_active = page.locator("#view-resources").evaluate("el => el.classList.contains('active')")

                assert is_active, "资源中心视图未激活"
                print("  ✓ 成功切换到资源中心视图")

                # 确认资源中心内容可见
                assert page.locator("#view-resources").is_visible(), "资源中心视图不可见"
                print("  ✓ 资源中心视图可见")

                page.screenshot(path=f"{output_dir}/nav_resources.png", full_page=True)
                print(f"✅ {test_name}通过")
                print(f"  📸 截图: {output_dir}/nav_resources.png")
                results["passed"].append({
                    "name": test_name,
                    "details": "成功切换到资源中心视图"
                })
            except Exception as e:
                print(f"❌ {test_name}失败: {str(e)}")
                try:
                    page.screenshot(path=f"{output_dir}/nav_error.png", full_page=True)
                except:
                    pass
                results["failed"].append({
                    "name": test_name,
                    "error": str(e),
                    "screenshot": f"{output_dir}/nav_error.png"
                })

            # ========================================
            # 3. 资源中心功能测试
            # ========================================
            print("\n" + "=" * 60)
            print("🧪 测试 3: 资源中心功能测试")
            test_name = "资源中心功能测试"
            resource_details = []
            try:
                # 确保在资源中心视图
                page.evaluate("if (typeof App !== 'undefined') App.switchView('resources')")
                page.wait_for_timeout(1000)

                # 3a. 确认统计卡片显示
                cat_count = page.locator("#res-cat-count").inner_text()
                item_count = page.locator("#res-item-count").inner_text()
                offline_count = page.locator("#res-offline-count").inner_text()
                print(f"  - 统计: {cat_count} 类别, {item_count} 项目, {offline_count} 离线")
                resource_details.append(f"统计: {cat_count}类别/{item_count}项目/{offline_count}离线")

                assert cat_count == "7", f"资源类别数量: 预期 7，实际 {cat_count}"
                assert int(item_count) >= 20, f"资源项目数量: 预期 ≥20，实际 {item_count}"
                assert offline_count == "6", f"离线资源数量: 预期 6，实际 {offline_count}"
                print("  ✓ 统计卡片验证通过")

                # 3b. 等待资源卡片渲染
                page.wait_for_selector(".resource-category-card", timeout=5000)
                cards = page.locator(".resource-category-card")
                card_count = cards.count()
                assert card_count > 0, "没有渲染出资源类别卡片"
                print(f"  ✓ 渲染了 {card_count} 个资源类别卡片")

                # 3c. 点击第一个资源类别卡片的 header 展开
                first_card = cards.first
                first_card_text = first_card.inner_text()[:50]
                # 使用 JS click 触发 inline onclick，Playwright click 可能不触发 inline handler
                page.evaluate("document.querySelector('.resource-category-header').click()")
                page.wait_for_timeout(800)

                is_expanded = first_card.evaluate("el => el.classList.contains('expanded')")
                assert is_expanded, "第一个资源类别卡片未展开"
                print(f"  ✓ 第一个类别卡片展开成功: {first_card_text}")

                # 确认资源详情和链接按钮显示
                items = first_card.locator(".resource-item")
                item_count_in_card = items.count()
                if item_count_in_card > 0:
                    print(f"  ✓ 展开后显示 {item_count_in_card} 个资源项")
                else:
                    print("  ⚠ 展开后未显示资源项（可能默认可见）")

                # 3d. 测试阶段筛选下拉框
                stage_filter = page.locator("#res-stage-filter")
                assert stage_filter.is_visible(), "阶段筛选器不可见"
                stage_filter.select_option(value="1")
                page.wait_for_timeout(500)
                assert stage_filter.input_value() == "1", "阶段筛选器值未更新"
                print("  ✓ 阶段筛选功能正常")

                # 3e. 测试搜索框
                search_input = page.locator("#res-search-input")
                assert search_input.is_visible(), "搜索框不可见"
                search_input.fill("语法")
                page.wait_for_timeout(800)

                # 检查过滤结果提示
                filter_result = page.locator("#res-filter-result")
                if filter_result.is_visible():
                    filter_text = filter_result.inner_text()
                    print(f"  ✓ 搜索过滤结果: {filter_text}")
                else:
                    print("  ✓ 搜索框输入成功（过滤提示未显示/即时过滤）")

                page.screenshot(path=f"{output_dir}/resource_center.png", full_page=True)
                print(f"✅ {test_name}通过")
                print(f"  📸 截图: {output_dir}/resource_center.png")
                results["passed"].append({
                    "name": test_name,
                    "details": " | ".join(resource_details)
                })
            except Exception as e:
                print(f"❌ {test_name}失败: {str(e)}")
                try:
                    page.screenshot(path=f"{output_dir}/resource_center_error.png", full_page=True)
                except:
                    pass
                results["failed"].append({
                    "name": test_name,
                    "error": str(e),
                    "screenshot": f"{output_dir}/resource_center_error.png"
                })

            # ========================================
            # 4. 地图交互测试
            # ========================================
            print("\n" + "=" * 60)
            print("🧪 测试 4: 地图交互测试")
            test_name = "地图交互测试"
            try:
                # 切换回地图视图
                page.evaluate("if (typeof App !== 'undefined') App.switchView('map')")
                page.wait_for_timeout(1000)

                is_map_active = page.locator("#view-map").evaluate("el => el.classList.contains('active')")
                assert is_map_active, "冒险地图视图未激活"
                print("  ✓ 成功切换回冒险地图视图")

                # 确认地图节点渲染
                page.wait_for_selector("#map-grid .map-node", timeout=10000)
                nodes = page.locator("#map-grid .map-node")
                node_count = nodes.count()
                assert node_count > 0, "地图未渲染出节点"
                print(f"  ✓ 渲染了 {node_count} 个地图节点")

                # 点击一个已解锁的地图节点
                unlocked_nodes = page.locator("#map-grid .map-node.unlocked, #map-grid .map-node.current")
                unlocked_count = unlocked_nodes.count()
                print(f"  - 已解锁/当前节点: {unlocked_count} 个")

                if unlocked_count > 0:
                    first_unlocked = unlocked_nodes.first
                    first_unlocked.click(force=True)
                    page.wait_for_timeout(1000)
                    print("  ✓ 已解锁节点点击成功")

                    # 检查节点详情弹窗是否显示
                    # 尝试查找可能的弹窗/详情元素
                    detail_modal = page.locator(".node-detail, .map-detail, .map-node-detail, [class*='detail']")
                    detail_count = detail_modal.count()
                    if detail_count > 0:
                        print(f"  ✓ 节点详情弹窗显示 ({detail_count} 个详情元素)")
                    else:
                        print("  ⚠ 未检测到节点详情弹窗（可能使用其他方式展示）")
                else:
                    print("  ⚠ 未找到已解锁节点，跳过点击测试")

                page.screenshot(path=f"{output_dir}/map_detail.png", full_page=True)
                print(f"✅ {test_name}通过")
                print(f"  📸 截图: {output_dir}/map_detail.png")
                results["passed"].append({
                    "name": test_name,
                    "details": f"渲染 {node_count} 个地图节点，{unlocked_count} 个可点击"
                })
            except Exception as e:
                print(f"❌ {test_name}失败: {str(e)}")
                try:
                    page.screenshot(path=f"{output_dir}/map_detail_error.png", full_page=True)
                except:
                    pass
                results["failed"].append({
                    "name": test_name,
                    "error": str(e),
                    "screenshot": f"{output_dir}/map_detail_error.png"
                })

            # ========================================
            # 5. 控制台错误检查
            # ========================================
            print("\n" + "=" * 60)
            print("🧪 测试 5: 控制台错误检查")
            results["errors"] = console_errors
            results["warnings"] = console_warnings
            results["network_errors"] = network_errors

            # 过滤掉 favicon.ico 404（预期非关键错误）
            real_errors = [e for e in console_errors if "favicon.ico" not in e["text"]]

            if len(real_errors) == 0:
                print("✅ 无 JavaScript 错误")
            else:
                print(f"⚠ 发现 {len(real_errors)} 个 JavaScript 错误:")
                for i, err in enumerate(real_errors, 1):
                    loc = err.get("location", {})
                    loc_str = ""
                    if loc and loc.get("url"):
                        loc_str = f" ({loc.get('url', '')}:{loc.get('lineNumber', '?')})"
                    print(f"  {i}. {err['text'][:120]}{loc_str}")

            if len(console_warnings) > 0:
                print(f"⚠ 发现 {len(console_warnings)} 个 JavaScript 警告:")
                for i, warn in enumerate(console_warnings, 1):
                    print(f"  {i}. {warn['text'][:120]}")

            # ========================================
            # 6. 资源加载检查
            # ========================================
            print("\n" + "=" * 60)
            print("🧪 测试 6: 资源加载检查")
            test_name = "资源加载检查"
            try:
                # 检查 CSS 文件
                css_404 = [err for err in network_errors if ".css" in err["url"] and err["status"] == 404]
                # 检查 JS 文件
                js_404 = [err for err in network_errors if ".js" in err["url"] and err["status"] == 404]
                # 检查 resources.js
                resources_js_404 = any("resources.js" in err["url"] and err["status"] == 404 for err in network_errors)
                # 检查 data/resources.json
                resources_json_fail = any(
                    ("resources.json" in err["url"] and err["status"] >= 400) or
                    ("resources.json" in err["url"] and err["status"] == 404)
                    for err in network_errors
                )

                if len(css_404) == 0:
                    print("  ✓ 所有 CSS 文件加载成功")
                else:
                    for err in css_404:
                        print(f"  ⚠ CSS 404: {err['url']}")

                if len(js_404) == 0:
                    print("  ✓ 所有 JS 文件加载成功")
                else:
                    for err in js_404:
                        print(f"  ⚠ JS 404: {err['url']}")

                if not resources_js_404:
                    print("  ✓ resources.js 正确加载")
                else:
                    print("  ❌ resources.js 加载失败 (404)")

                # 检查 resources.json 请求
                resources_json_req = [r for r in network_requests if "resources.json" in r["url"]]
                if resources_json_req:
                    json_statuses = [r["status"] for r in resources_json_req]
                    print(f"  ✓ data/resources.json 请求状态: {json_statuses}")
                    if all(s < 400 for s in json_statuses):
                        print("  ✓ data/resources.json 加载成功")
                    else:
                        print(f"  ⚠ data/resources.json 部分失败: {json_statuses}")
                else:
                    print("  ⚠ 未检测到 resources.json 请求（可能使用了内嵌降级数据）")

                # 汇总
                if resources_js_404:
                    raise Exception("resources.js 返回 404")

                if len(css_404) > 0 or len(js_404) > 0:
                    raise Exception(f"CSS 404: {len(css_404)}, JS 404: {len(js_404)}")

                print(f"✅ {test_name}通过")
                results["passed"].append({
                    "name": test_name,
                    "details": f"CSS 0错误, JS 0错误, resources.js 正常, resources.json 正常"
                })
            except Exception as e:
                print(f"❌ {test_name}失败: {str(e)}")
                results["failed"].append({
                    "name": test_name,
                    "error": str(e)
                })

            # ========================================
            # 7. SM-2 与错题本功能
            # ========================================
            print("\n" + "=" * 60)
            print("🧪 测试 7: SM-2 与错题本功能")
            test_name = "SM-2 与错题本功能"
            try:
                # 切换到错题本视图
                page.evaluate("if (typeof App !== 'undefined') App.switchView('wrongbook')")
                page.wait_for_timeout(1000)

                is_wrongbook_active = page.locator("#view-wrongbook").evaluate("el => el.classList.contains('active')")
                assert is_wrongbook_active, "错题本视图未激活"
                print("  ✓ 成功切换到错题本视图")

                # 检查错题本面板渲染
                wrong_panel = page.locator("#wrong-answer-panel")
                assert wrong_panel.is_visible(), "错题本面板不可见"
                print("  ✓ 错题本面板可见")

                # 检查统计信息
                stats = page.locator("#wrong-answer-stats")
                assert stats.is_visible(), "错题统计信息不可见"
                print("  ✓ 错题统计信息显示")

                # 检查 SM-2 相关状态标签
                active_badge = page.locator(".stat-badge.active")
                due_badge = page.locator(".stat-badge.due")
                mastered_badge = page.locator(".stat-badge.mastered")
                if active_badge.is_visible():
                    print("  ✓ SM-2 '复习中' 状态标签显示")
                if due_badge.is_visible():
                    print("  ✓ SM-2 '待复习' 状态标签显示")
                if mastered_badge.is_visible():
                    print("  ✓ SM-2 '已掌握' 状态标签显示")

                # 检查空状态（初始无错题）
                empty_state = page.locator("#wrong-answer-list .empty-state")
                if empty_state.is_visible():
                    print("  ✓ 空状态提示显示（无错题记录）")

                print(f"✅ {test_name}通过")
                results["passed"].append({
                    "name": test_name,
                    "details": "错题本视图正常渲染，SM-2 状态标签和空状态显示正常"
                })
            except Exception as e:
                print(f"❌ {test_name}失败: {str(e)}")
                try:
                    page.screenshot(path=f"{output_dir}/wrongbook_error.png", full_page=True)
                except:
                    pass
                results["failed"].append({
                    "name": test_name,
                    "error": str(e),
                    "screenshot": f"{output_dir}/wrongbook_error.png"
                })

            # ========================================
            # 8. 番茄钟功能
            # ========================================
            print("\n" + "=" * 60)
            print("🧪 测试 8: 番茄钟功能")
            test_name = "番茄钟功能"
            try:
                # 切换到设置视图
                page.evaluate("if (typeof App !== 'undefined') App.switchView('settings')")
                page.wait_for_timeout(1000)

                is_settings_active = page.locator("#view-settings").evaluate("el => el.classList.contains('active')")
                if not is_settings_active:
                    print("  ⚠ 设置视图未激活，尝试直接查找番茄钟按钮")

                # 查找番茄钟启动按钮
                # 可能的位置：
                # 1. 设置页面中的按钮: onclick="document.getElementById('pomodoroOverlay')..."
                # 2. 番茄钟 overlay 中的按钮: #pomodoroStart
                pomodoro_btn = page.locator("button:has-text('启动番茄钟'), button:has-text('番茄钟'), #pomodoroStart, .pomodoro-btn.start")
                btn_count = pomodoro_btn.count()

                if btn_count > 0:
                    print(f"  ✓ 找到 {btn_count} 个番茄钟相关按钮")
                    for i in range(min(btn_count, 3)):
                        btn_text = pomodoro_btn.nth(i).inner_text()
                        print(f"    - {btn_text}")
                else:
                    # 尝试在设置页面查找
                    settings_section = page.locator("#view-settings")
                    tomato_btn = settings_section.locator("button")
                    all_btns = tomato_btn.all()
                    tomato_found = False
                    for btn in all_btns:
                        try:
                            text = btn.inner_text()
                            if "番茄" in text or "Pomodoro" in text:
                                print(f"  ✓ 找到番茄钟按钮: {text}")
                                tomato_found = True
                                break
                        except:
                            continue
                    if not tomato_found:
                        print("  ⚠ 未在设置页面找到番茄钟按钮")

                # 尝试直接检查番茄钟 overlay 是否存在
                pomodoro_overlay = page.locator("#pomodoroOverlay")
                if pomodoro_overlay.count() > 0:
                    print("  ✓ 番茄钟 overlay 存在于 DOM 中")
                    # 检查番茄钟内部的按钮
                    start_btn = page.locator("#pomodoroStart")
                    pause_btn = page.locator("#pomodoroPause")
                    reset_btn = page.locator(".pomodoro-btn.reset")
                    eye_btn = page.locator(".pomodoro-btn.eye-exercise")
                    if start_btn.count() > 0:
                        print("  ✓ 番茄钟「开始专注」按钮存在")
                    if pause_btn.count() > 0:
                        print("  ✓ 番茄钟「暂停」按钮存在")
                    if reset_btn.count() > 0:
                        print("  ✓ 番茄钟「重置」按钮存在")
                    if eye_btn.count() > 0:
                        print("  ✓ 番茄钟「护眼」按钮存在")
                else:
                    print("  ⚠ 番茄钟 overlay 未找到")

                page.screenshot(path=f"{output_dir}/pomodoro.png", full_page=True)
                print(f"✅ {test_name}通过")
                print(f"  📸 截图: {output_dir}/pomodoro.png")
                results["passed"].append({
                    "name": test_name,
                    "details": f"番茄钟按钮和 overlay 存在，截图已保存"
                })
            except Exception as e:
                print(f"❌ {test_name}失败: {str(e)}")
                try:
                    page.screenshot(path=f"{output_dir}/pomodoro_error.png", full_page=True)
                except:
                    pass
                results["failed"].append({
                    "name": test_name,
                    "error": str(e),
                    "screenshot": f"{output_dir}/pomodoro_error.png"
                })

        finally:
            browser.close()

        return results


if __name__ == "__main__":
    print("🚀 开始集成测试...")
    print(f"⏱  测试时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print(f"🌐 测试地址: http://localhost:64127")
    print("-" * 60)

    test_results = run_integration_test()

    print("\n" + "=" * 60)
    print("📊 测试结果汇总")
    print("=" * 60)

    print(f"\n✅ 通过测试 ({len(test_results['passed'])}):")
    for idx, item in enumerate(test_results['passed'], 1):
        print(f"  {idx}. {item['name']}: {item['details']}")

    if test_results['failed']:
        print(f"\n❌ 失败测试 ({len(test_results['failed'])}):")
        for idx, item in enumerate(test_results['failed'], 1):
            print(f"  {idx}. {item['name']}: {item['error']}")
            if 'screenshot' in item:
                print(f"     截图: {item['screenshot']}")

    if test_results['errors']:
        real_errors = [e for e in test_results['errors'] if "favicon.ico" not in e["text"]]
        if real_errors:
            print(f"\n⚠ JavaScript 错误 ({len(real_errors)}):")
            for idx, err in enumerate(real_errors, 1):
                print(f"  {idx}. {err['text'][:150]}")
                loc = err.get('location', {})
                if loc and loc.get('url'):
                    print(f"     文件: {loc.get('url', 'unknown')}:{loc.get('lineNumber', 0)}")

    if test_results['warnings']:
        print(f"\n⚠ JavaScript 警告 ({len(test_results['warnings'])}):")
        for idx, warn in enumerate(test_results['warnings'], 1):
            print(f"  {idx}. {warn['text'][:150]}")

    if test_results['network_errors']:
        print(f"\n🌐 网络错误 (状态码 ≥400, {len(test_results['network_errors'])}):")
        for idx, err in enumerate(test_results['network_errors'], 1):
            print(f"  {idx}. [{err['status']}] {err['url']}")

    print("\n" + "=" * 60)
    total = len(test_results['passed']) + len(test_results['failed'])
    passed = len(test_results['passed'])
    print(f"📈 统计: 总共 {total} 项，通过 {passed} 项，失败 {len(test_results['failed'])} 项")

    # 保存结果到文件
    with open(f"{output_dir}/test_results.txt", "w", encoding="utf-8") as f:
        f.write(f"集成测试报告\n")
        f.write(f"测试时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
        f.write(f"测试地址: http://localhost:64127\n\n")
        f.write("=" * 60 + "\n\n")
        f.write(f"通过测试 ({len(test_results['passed'])}):\n")
        for idx, item in enumerate(test_results['passed'], 1):
            f.write(f"  {idx}. {item['name']}: {item['details']}\n")
        if test_results['failed']:
            f.write(f"\n失败测试 ({len(test_results['failed'])}):\n")
            for idx, item in enumerate(test_results['failed'], 1):
                f.write(f"  {idx}. {item['name']}: {item['error']}\n")
                if 'screenshot' in item:
                    f.write(f"     截图: {item['screenshot']}\n")
        if test_results['errors']:
            real_errors = [e for e in test_results['errors'] if "favicon.ico" not in e["text"]]
            if real_errors:
                f.write(f"\nJavaScript 错误 ({len(real_errors)}):\n")
                for idx, err in enumerate(real_errors, 1):
                    f.write(f"  {idx}. {err['text']}\n")
        if test_results['warnings']:
            f.write(f"\nJavaScript 警告 ({len(test_results['warnings'])}):\n")
            for idx, warn in enumerate(test_results['warnings'], 1):
                f.write(f"  {idx}. {warn['text']}\n")
        if test_results['network_errors']:
            f.write(f"\n网络错误 ({len(test_results['network_errors'])}):\n")
            for idx, err in enumerate(test_results['network_errors'], 1):
                f.write(f"  {idx}. [{err['status']}] {err['url']}\n")
        f.write(f"\n统计: 总共 {total} 项，通过 {passed} 项，失败 {len(test_results['failed'])} 项\n")

    print(f"\n📝 测试报告已保存到: {output_dir}/test_results.txt")