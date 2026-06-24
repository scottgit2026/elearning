/**
 * ============================================================================
 * 冒险岛英语学习系统 — 错题花园可视化
 * 实现：错题→花朵映射，生长/枯萎/开花动画，与 WrongAnswerTracker 联动
 * ============================================================================
 */
(function (global) {
  'use strict';

  var _today = (typeof todayStr === 'function') ? todayStr : function () {
    return new Date().toISOString().split('T')[0];
  };
  var _load = (typeof loadData === 'function') ? loadData : function (k, d) {
    try { var r = localStorage.getItem('elite_english_' + k); return r ? JSON.parse(r) : d; }
    catch (e) { return d; }
  };
  var _save = (typeof saveData === 'function') ? saveData : function (k, v) {
    try { localStorage.setItem('elite_english_' + k, JSON.stringify(v)); return true; }
    catch (e) { return false; }
  };

  // 花朵状态定义
  var FlowerStates = {
    SEED: 0,      // 种子 → 刚错一次
    SPROUT: 1,    // 幼苗 → 错两次
    GROWING: 2,   // 生长 → 错三次
    BLOOM: 3,     // 开花 → 做对后绽放
    WITHERED: 4   // 枯萎 → 长期没复习
  };

  // 花朵颜色映射（按错误类型）
  var FlowerColors = {
    spelling: '#E91E63',    // 拼写错误 → 粉色
    vocabulary: '#9C27B0',  // 词汇混淆 → 紫色
    grammar: '#FF9800',     // 语法错误 → 橙色
    comprehension: '#2196F3', // 阅读理解 → 蓝色
    pronunciation: '#4CAF50' // 发音错误 → 绿色
  };

  // 默认图标
  var FlowerEmojis = ['🌱', '🌿', '🌿', '🌸', '🍂'];

  var WrongGarden = {
    STORAGE_KEY: 'wrongGarden',
    CELL_SIZE: 60,
    GRID_SIZE: 8,

    /** 获取花园数据 */
    getData: function () {
      return _load(this.STORAGE_KEY, {});
    },

    /** 更新花朵状态 */
    updateFlower: function (wrongEntry) {
      var data = this.getData();
      var id = wrongEntry.id;

      if (!data[id]) {
        data[id] = {
          id: id,
          wrongType: wrongEntry.type || 'vocabulary',
          unit: wrongEntry.unit || 'unknown',
          state: FlowerStates.SEED,
          lastUpdated: Date.now(),
          wrongCount: 1,
          correctCount: 0
        };
      } else {
        if (wrongEntry.mastered) {
          data[id].state = FlowerStates.BLOOM;
        } else if (wrongEntry.lastResult === 'wrong') {
          data[id].wrongCount = (data[id].wrongCount || 1) + 1;
          if (data[id].state < FlowerStates.GROWING) {
            data[id].state++;
          }
        } else if (wrongEntry.lastResult === 'correct') {
          data[id].correctCount = (data[id].correctCount || 0) + 1;
          if (wrongEntry.mastered) {
            data[id].state = FlowerStates.BLOOM;
          }
        }
        data[id].lastUpdated = Date.now();
        // 超过30天没复习 → 枯萎
        if ((Date.now() - data[id].lastUpdated) > 30 * 24 * 3600000) {
          data[id].state = FlowerStates.WITHERED;
        }
      }

      _save(this.STORAGE_KEY, data);
      return data[id];
    },

    /** 枯萎陈旧花朵 */
    checkWithered: function () {
      var data = this.getData();
      var count = 0;
      Object.keys(data).forEach(function (id) {
        if ((Date.now() - data[id].lastUpdated) > 30 * 24 * 3600000) {
          if (data[id].state !== FlowerStates.WITHERED) {
            data[id].state = FlowerStates.WITHERED;
            count++;
          }
        }
      });
      if (count > 0) _save(this.STORAGE_KEY, data);
      return count;
    },

    /** 生成花园 HTML */
    renderGarden: function (containerId) {
      var data = this.getData();
      var wrongs = WrongAnswerTracker ? WrongAnswerTracker.getAll() : [];
      var wrongMap = {};
      wrongs.forEach(function (w) { wrongMap[w.id] = w; });

      // 按单元分组
      var byUnit = {};
      Object.keys(data).forEach(function (id) {
        var item = data[id];
        if (!byUnit[item.unit]) byUnit[item.unit] = [];
        byUnit[item.unit].push(item);
      });

      var html = '<div class="wrong-garden-container">';
      html += '<div class="garden-header">';
      html += '<h3>🌻 错题花园</h3>';
      html += '<p class="garden-desc">每道错题都是一朵花，做对了就会开花～<br>状态：种子 → 幼苗 → 生长 → 开花，30天不复习会枯萎</p>';
      html += '<div class="garden-legend">';
      html += '<span class="legend-item legend-seed">🌱 种子</span>';
      html += '<span class="legend-item legend-sprout">🌿 幼苗</span>';
      html += '<span class="legend-item legend-growing">🌿 生长</span>';
      html += '<span class="legend-item legend-bloom">🌸 开花</span>';
      html += '<span class="legend-item legend-withered">🍂 枯萎</span>';
      html += '</div></div>';

      var units = Object.keys(byUnit).sort();
      units.forEach(function (unit) {
        var flowers = byUnit[unit];
        html += '<div class="garden-unit">';
        html += '<div class="unit-title">' + (unit === 'unknown' ? '未分类' : unit) + '</div>';
        html += '<div class="garden-grid">';
        flowers.forEach(function (flower) {
          var wrong = wrongMap[flower.id];
          var qtext = wrong ? wrong.question : 'unknown';
          var emoji = FlowerEmojis[flower.state] || FlowerEmojis[0];
          var color = FlowerColors[flower.wrongType] || '#795548';
          var size = 40 + (flower.correctCount * 4);
          var opacity = flower.state === FlowerStates.WITHERED ? 0.5 : 1;
          var bloomClass = flower.state === FlowerStates.BLOOM ? 'bloom-animation' : '';
          html += '<div class="garden-flower ' + bloomClass + '" ' +
            'data-id="' + flower.id + '" ' +
            'data-state="' + flower.state + '" ' +
            'style="width:' + size + 'px;height:' + size + 'px;opacity:' + opacity + ';" ' +
            'title="' + qtext + '">' +
            '<span class="flower-emoji" style="color:' + color + ';">' + emoji + '</span>' +
            '</div>';
        });
        html += '</div></div>';
      });

      if (units.length === 0) {
        html += '<div class="empty-garden"><div class="empty-icon">🌱</div><p>花园还空着</p><p>答错的题目会自动变成种子，长在这里</p></div>';
      }

      html += '</div>';
      return html;
    },

    /** 点击花朵跳转到错题本 */
    bindClick: function (containerId, navigateFn) {
      var container = document.getElementById(containerId);
      if (!container) return;
      container.addEventListener('click', function (e) {
        var flower = e.target.closest('.garden-flower');
        if (!flower) return;
        var id = flower.getAttribute('data-id');
        if (navigateFn && typeof navigateFn === 'function') {
          navigateFn(id);
        } else if (typeof App !== 'undefined' && App.switchView) {
          App.switchView('wrongbook');
          setTimeout(function () {
            var el = document.querySelector('[data-id="' + id + '"]');
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              el.style.transform = 'scale(1.2)';
              setTimeout(function () { el.style.transform = 'scale(1)'; }, 300);
            }
          }, 200);
        }
      });
    }
  };

  // 导出
  global.WrongGarden = WrongGarden;
  global.FlowerStates = FlowerStates;
  global.FlowerColors = FlowerColors;

  console.log('[WrongGarden] 错题花园模块已加载');
})(typeof window !== 'undefined' ? window : global);