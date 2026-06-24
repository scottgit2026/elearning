/**
 * ============================================================================
 * 学习资源中心 — 7大类免费离线适配资源
 * 沪教版牛津英语四年级优等生超前进阶
 * 数据从 data/resources.json 加载，失败时使用内嵌降级数据
 * ============================================================================
 */
(function (global) {
  'use strict';

  // =======================================================================
  // 内嵌降级数据（与 resources.json 保持同步）
  // =======================================================================
  var FALLBACK_DATA = {
    textbookSync: {
      id: 'textbook',
      name: '沪教版教材同步',
      icon: '📖',
      description: '100%匹配沪教牛津版教材体系，校内同步夯实核心素材',
      color: '#4CAF50',
      items: [
        {
          id: 'shanghai-micro-school',
          source: '上海微校（上海市空中课堂）',
          sourceUrl: 'https://smile.shec.edu.cn/',
          authority: '上海市教委官方公益平台',
          description: '沪教牛津版小学英语 4-7 年级全册同步授课视频、单元知识点精讲、期末复习课',
          stageRange: [1, 6],
          type: 'video',
          links: [
            { label: '4A 全册同步课', url: 'https://smile.shec.edu.cn/', grade: '四年级上' },
            { label: '4B 全册同步课', url: 'https://smile.shec.edu.cn/', grade: '四年级下' },
            { label: '5A 预习课', url: 'https://smile.shec.edu.cn/', grade: '五年级上' },
            { label: '单元知识点精讲', url: 'https://smile.shec.edu.cn/', grade: '综合' },
            { label: '期末复习课', url: 'https://smile.shec.edu.cn/', grade: '综合' }
          ],
          offlineNote: '需联网观看官方课程',
          tags: ['官方', '课标同步', '权威']
        },
        {
          id: 'bilibili-oxford-animation',
          source: 'B站沪教牛津英语课文动画',
          sourceUrl: 'https://search.bilibili.com/all?keyword=沪教牛津英语+课文动画',
          authority: 'B站教育类UP主公开投稿',
          description: '动画化课文、单元单词跟读、语法点拆解，每个知识点配置2-3个备用链接',
          stageRange: [1, 5],
          type: 'video',
          links: [
            { label: '4A 课文动画版', url: 'https://search.bilibili.com/all?keyword=沪教牛津英语+四年级上+课文动画', fallback: 'https://search.bilibili.com/all?keyword=牛津英语+4A+课文', grade: '四年级上' },
            { label: '4B 课文动画版', url: 'https://search.bilibili.com/all?keyword=沪教牛津英语+四年级下+课文动画', fallback: 'https://search.bilibili.com/all?keyword=牛津英语+4B+课文', grade: '四年级下' },
            { label: '单元单词带读', url: 'https://search.bilibili.com/all?keyword=沪教牛津英语+单词跟读', fallback: 'https://search.bilibili.com/all?keyword=牛津英语+单词朗读', grade: '综合' },
            { label: '语法点精讲', url: 'https://search.bilibili.com/all?keyword=沪教牛津英语+语法', fallback: 'https://search.bilibili.com/all?keyword=小学英语语法+沪教版', grade: '综合' }
          ],
          offlineNote: '需联网观看B站视频',
          tags: ['动画', '跟读', '语法'],
          compliance: '完整标注资源来源与创作者信息，仅限个人学习使用，不剪辑、不二次传播'
        },
        {
          id: 'bilibili-exam-tutorial',
          source: 'B站上海校内真题讲解',
          sourceUrl: 'https://search.bilibili.com/all?keyword=上海小学英语+真题',
          authority: 'B站教育类UP主公开投稿',
          description: '上海校内真题解析、易错题讲解、考试技巧',
          stageRange: [2, 6],
          type: 'video',
          links: [
            { label: '四年级真题解析', url: 'https://search.bilibili.com/all?keyword=上海四年级英语+真题', fallback: 'https://search.bilibili.com/all?keyword=上海小学英语+试卷', grade: '四年级' },
            { label: '易错题专项', url: 'https://search.bilibili.com/all?keyword=小学英语易错题+上海', fallback: 'https://search.bilibili.com/all?keyword=英语易错题+小学', grade: '综合' }
          ],
          offlineNote: '需联网观看B站视频',
          tags: ['真题', '考试', '易错'],
          compliance: '完整标注资源来源与创作者信息，仅限个人学习使用'
        }
      ]
    },
    gradedListening: {
      id: 'listening',
      name: '分级听力与动画泛听',
      icon: '🎧',
      description: '泛听磨耳朵、培养语感，难度随学习阶段阶梯递进',
      color: '#2196F3',
      items: [
        {
          id: 'little-fox',
          source: 'Little Fox English（小狐狸英语）',
          sourceUrl: 'https://www.littlefox.com/',
          authority: 'B站官方账号公开投稿 / 官网免费级内容',
          description: 'L1-L9 难度分级英语动画，覆盖虚构故事、科普启蒙两大主题',
          stageRange: [1, 4],
          type: 'video',
          links: [
            { label: 'L1 入门级', url: 'https://search.bilibili.com/all?keyword=Little+Fox+L1', fallback: 'https://www.littlefox.com/en/readers', level: 'L1', lexile: 'BR-200L', stage: 1 },
            { label: 'L2 基础级', url: 'https://search.bilibili.com/all?keyword=Little+Fox+L2', fallback: 'https://www.littlefox.com/en/readers', level: 'L2', lexile: '100L-300L', stage: 1 },
            { label: 'L3 进阶级', url: 'https://search.bilibili.com/all?keyword=Little+Fox+L3', fallback: 'https://www.littlefox.com/en/readers', level: 'L3', lexile: '200L-400L', stage: 2 },
            { label: 'L4-L5 中级', url: 'https://search.bilibili.com/all?keyword=Little+Fox+L4', fallback: 'https://www.littlefox.com/en/readers', level: 'L4-L5', lexile: '300L-550L', stage: 3 },
            { label: 'L6-L7 中高级', url: 'https://search.bilibili.com/all?keyword=Little+Fox+L6', fallback: 'https://www.littlefox.com/en/readers', level: 'L6-L7', lexile: '450L-700L', stage: 4 }
          ],
          offlineNote: '需联网观看，部分内容官网免费',
          tags: ['分级动画', '故事', '科普', '泛听']
        },
        {
          id: 'bbc-earth-kids',
          source: 'BBC Earth Kids',
          sourceUrl: 'https://www.bbcearth.com/',
          authority: 'B站官方授权科普片段 / 官网免费公开内容',
          description: '自然、动物、地理类科普短视频，语言地道',
          stageRange: [3, 6],
          type: 'video',
          links: [
            { label: '动物世界系列', url: 'https://search.bilibili.com/all?keyword=BBC+Earth+Kids+animals', fallback: 'https://www.bbcearth.com/', topic: '动物' },
            { label: '海洋探索系列', url: 'https://search.bilibili.com/all?keyword=BBC+Earth+ocean+kids', fallback: 'https://www.bbcearth.com/', topic: '海洋' },
            { label: '自然奇观系列', url: 'https://search.bilibili.com/all?keyword=BBC+Earth+nature+kids', fallback: 'https://www.bbcearth.com/', topic: '自然' },
            { label: '地理探险系列', url: 'https://search.bilibili.com/all?keyword=BBC+Earth+geography+kids', fallback: 'https://www.bbcearth.com/', topic: '地理' }
          ],
          offlineNote: '需联网观看',
          tags: ['科普', '非虚构', '地道发音'],
          thinkingPrompts: [
            'What is the most surprising animal fact you learned from this video?',
            'How do animals adapt to their environment? Give an example.',
            'If you could explore any place on Earth, where would you go and why?'
          ]
        },
        {
          id: 'disney-magic-english',
          source: '迪士尼神奇英语',
          sourceUrl: 'https://search.bilibili.com/all?keyword=迪士尼神奇英语',
          authority: '公开免费的经典少儿英语教学片段',
          description: '经典迪士尼片段改编的教学内容，生活化句型密集',
          stageRange: [1, 3],
          type: 'video',
          links: [
            { label: '第1-10集', url: 'https://search.bilibili.com/all?keyword=迪士尼神奇英语+1', fallback: 'https://search.bilibili.com/all?keyword=Disney+Magic+English', level: '入门' },
            { label: '第11-20集', url: 'https://search.bilibili.com/all?keyword=迪士尼神奇英语+11', fallback: 'https://search.bilibili.com/all?keyword=Disney+Magic+English', level: '基础' },
            { label: '第21-32集', url: 'https://search.bilibili.com/all?keyword=迪士尼神奇英语+21', fallback: 'https://search.bilibili.com/all?keyword=Disney+Magic+English', level: '进阶' }
          ],
          offlineNote: '需联网观看',
          tags: ['动画', '口语跟读', '角色扮演', '生活化'],
          activities: ['影子跟读训练', '情景角色扮演', '句型模仿秀']
        }
      ]
    },
    gradedReading: {
      id: 'reading',
      name: '分级阅读',
      icon: '📚',
      description: '覆盖虚构故事与非虚构科普，匹配各阶段蓝思值要求',
      color: '#FF9800',
      items: [
        {
          id: 'oxford-owl',
          source: 'Oxford Owl 牛津免费电子图书馆',
          sourceUrl: 'https://www.oxfordowl.co.uk/',
          authority: '牛津大学出版社官方免费专区',
          description: '数百本牛津树系列免费分级电子书',
          stageRange: [1, 6],
          type: 'ebook',
          links: [
            { label: 'L1-L3 入门级有声书', url: 'https://www.oxfordowl.co.uk/for-home/find-a-book/library-page/', fallback: 'https://www.oxfordowl.co.uk/', level: '入门', lexile: 'BR-200L', stage: 1 },
            { label: 'L4-L6 基础级有声书', url: 'https://www.oxfordowl.co.uk/for-home/find-a-book/library-page/', fallback: 'https://www.oxfordowl.co.uk/', level: '基础', lexile: '200L-400L', stage: 2 },
            { label: 'L7-L9 进阶级', url: 'https://www.oxfordowl.co.uk/for-home/find-a-book/library-page/', fallback: 'https://www.oxfordowl.co.uk/', level: '进阶', lexile: '400L-600L', stage: 3 },
            { label: 'L10+ 高阶 + 科普', url: 'https://www.oxfordowl.co.uk/for-home/find-a-book/library-page/', fallback: 'https://www.oxfordowl.co.uk/', level: '高阶', lexile: '500L-800L', stage: 4 }
          ],
          offlineNote: '需注册免费牛津账号',
          tags: ['牛津树', '分级阅读', '有声书', '权威'],
          compliance: '仅做跳转引导，不批量下载、不转载内容',
          registerGuide: '访问官网注册免费家长账号，即可浏览全部免费电子书'
        },
        {
          id: 'nat-geo-kids',
          source: 'National Geographic Kids',
          sourceUrl: 'https://kids.nationalgeographic.com/',
          authority: '官网免费公开科普文章',
          description: '自然、地理、生物类非虚构文本/视频',
          stageRange: [2, 6],
          type: 'mixed',
          links: [
            { label: 'Animals 动物专栏', url: 'https://kids.nationalgeographic.com/animals/', fallback: 'https://search.bilibili.com/all?keyword=National+Geographic+Kids+animals', topic: '动物', lexile: '400L-700L', stage: 2 },
            { label: 'Science 科学专栏', url: 'https://kids.nationalgeographic.com/science/', fallback: 'https://search.bilibili.com/all?keyword=National+Geographic+Kids+science', topic: '科学', lexile: '500L-800L', stage: 3 },
            { label: 'History 历史专栏', url: 'https://kids.nationalgeographic.com/history/', fallback: 'https://search.bilibili.com/all?keyword=National+Geographic+Kids+history', topic: '历史', lexile: '500L-800L', stage: 4 },
            { label: 'Weird But True', url: 'https://kids.nationalgeographic.com/weird-but-true/', fallback: 'https://search.bilibili.com/all?keyword=National+Geographic+Kids+weird', topic: '奇趣', lexile: '400L-700L', stage: 2 }
          ],
          offlineNote: '需联网阅读',
          tags: ['非虚构', '科普', '权威', '思辨'],
          thinkingPrompts: [
            'What is the most interesting fact you learned from this article?',
            'How does this topic connect to what you learned in school?',
            'If you were a scientist studying this topic, what question would you want to answer next?'
          ]
        },
        {
          id: 'starfall',
          source: 'Starfall 免费启蒙板块',
          sourceUrl: 'https://www.starfall.com/',
          authority: 'Starfall 官网免费专区',
          description: '自然拼读、基础词汇、简单互动绘本',
          stageRange: [1, 2],
          type: 'interactive',
          links: [
            { label: 'ABCs 字母与自然拼读', url: 'https://www.starfall.com/h/ltr-classic/', fallback: 'https://www.starfall.com/', topic: '自然拼读' },
            { label: 'Learn to Read 基础阅读', url: 'https://www.starfall.com/h/ltr-classic/', fallback: 'https://www.starfall.com/', topic: '基础阅读' },
            { label: "It's Fun to Read", url: 'https://www.starfall.com/h/index-grades123.php', fallback: 'https://www.starfall.com/', topic: '趣味阅读' }
          ],
          offlineNote: '需联网互动，免费板块无需注册',
          tags: ['自然拼读', '启蒙', '互动绘本', '基础词汇']
        }
      ]
    },
    vocabGrammar: {
      id: 'vocab',
      name: '词汇与语法练习',
      icon: '📝',
      description: '单词默写、语法巩固，互动性强',
      color: '#9C27B0',
      items: [
        {
          id: 'quizlet-vocab',
          source: 'Quizlet 共享词库',
          sourceUrl: 'https://quizlet.com/',
          authority: 'Quizlet 平台用户公开共享的免费词库',
          description: '沪教版各单元词汇、KET高频词、易错词等单词卡',
          stageRange: [1, 6],
          type: 'interactive',
          links: [
            { label: '沪教版 4A 词汇卡', url: 'https://quizlet.com/search?query=沪教牛津英语+四年级&type=sets', fallback: 'https://quizlet.com/search?query=Oxford+English+grade+4&type=sets', topic: '四年级词汇' },
            { label: '沪教版 5A 词汇卡', url: 'https://quizlet.com/search?query=沪教牛津英语+五年级&type=sets', fallback: 'https://quizlet.com/search?query=Oxford+English+grade+5&type=sets', topic: '五年级词汇' },
            { label: 'KET 高频词汇卡', url: 'https://quizlet.com/search?query=KET+vocabulary&type=sets', fallback: 'https://quizlet.com/search?query=Cambridge+KET+words&type=sets', topic: 'KET词汇' },
            { label: '易错词专项卡', url: 'https://quizlet.com/search?query=常见英语易错词&type=sets', fallback: 'https://quizlet.com/search?query=common+English+spelling+mistakes&type=sets', topic: '易错词' }
          ],
          offlineNote: '需联网使用Quizlet',
          tags: ['单词卡', '拼写', '听写', 'KET'],
          compliance: '调用公开词库链接，标注词库来源，不用于商业用途'
        },
        {
          id: 'british-council-kids',
          source: 'British Council LearnEnglish Kids',
          sourceUrl: 'https://learnenglishkids.britishcouncil.org/',
          authority: '英国文化协会官方免费平台',
          description: '分级语法游戏、听力练习、读写习题',
          stageRange: [2, 6],
          type: 'interactive',
          links: [
            { label: 'Grammar Practice', url: 'https://learnenglishkids.britishcouncil.org/grammar-practice', fallback: 'https://learnenglishkids.britishcouncil.org/', topic: '语法', cefr: 'A1-B1' },
            { label: 'Listening', url: 'https://learnenglishkids.britishcouncil.org/listen-watch', fallback: 'https://learnenglishkids.britishcouncil.org/', topic: '听力', cefr: 'A1-B1' },
            { label: 'Reading & Writing', url: 'https://learnenglishkids.britishcouncil.org/read-write', fallback: 'https://learnenglishkids.britishcouncil.org/', topic: '读写', cefr: 'A1-B1' },
            { label: 'Fun & Games', url: 'https://learnenglishkids.britishcouncil.org/fun-games', fallback: 'https://learnenglishkids.britishcouncil.org/', topic: '游戏', cefr: 'A1-A2' }
          ],
          offlineNote: '需联网使用，完全免费',
          tags: ['语法', '听力', '读写', '剑桥衔接', '官方']
        }
      ]
    },
    shanghaiLocal: {
      id: 'shanghai',
      name: '上海本土特色',
      icon: '🏙️',
      description: '贴合上海学生生活经验，是系统本土化的专属补充',
      color: '#E91E63',
      items: [
        {
          id: 'shanghai-astronomy',
          source: '上海天文馆双语科普',
          sourceUrl: 'https://www.sstm-sam.org.cn/',
          authority: '上海天文馆官方平台',
          description: '天文知识双语科普',
          stageRange: [2, 6],
          type: 'mixed',
          links: [
            { label: '天文馆双语导览', url: 'https://www.sstm-sam.org.cn/', fallback: 'https://search.bilibili.com/all?keyword=上海天文馆+英语', topic: '天文' }
          ],
          offlineNote: '官网需联网浏览',
          tags: ['天文', '双语', '上海', '科普'],
          thinkingPrompts: [
            'If you could visit any planet in our solar system, which one would you choose and why?',
            'What do you think is the most interesting thing about black holes?'
          ]
        },
        {
          id: 'shanghai-metro',
          source: '上海地铁发展史双语内容',
          sourceUrl: 'https://service.shmetro.com/',
          authority: '上海地铁官方平台 / B站本土科普UP主',
          description: '上海地铁发展史、城市交通主题双语文章/短视频',
          stageRange: [2, 5],
          type: 'mixed',
          links: [
            { label: '上海地铁发展史（双语）', url: 'https://search.bilibili.com/all?keyword=上海地铁+发展史+英语', fallback: 'https://service.shmetro.com/', topic: '城市交通' }
          ],
          offlineNote: '需联网浏览',
          tags: ['交通', '城市', '上海', '双语'],
          thinkingPrompts: [
            'How does Shanghai Metro compare to subway systems in other cities?',
            'What are the advantages of taking the metro versus driving a car?'
          ]
        },
        {
          id: 'shanghai-huangpu-river',
          source: '黄浦江生态治理双语科普',
          sourceUrl: 'https://search.bilibili.com/all?keyword=黄浦江+生态治理+英语',
          authority: '上海文旅平台 / B站本土科普UP主',
          description: '黄浦江生态治理、苏州河治理等本土环境主题双语内容',
          stageRange: [3, 6],
          type: 'mixed',
          links: [
            { label: '黄浦江生态治理（双语）', url: 'https://search.bilibili.com/all?keyword=黄浦江+生态治理+英语', fallback: 'https://search.bilibili.com/all?keyword=Huangpu+River+ecology', topic: '生态环境' }
          ],
          offlineNote: '需联网浏览',
          tags: ['生态', '环保', '上海', '思辨'],
          thinkingPrompts: [
            'How has the Huangpu River changed over the past 20 years?',
            'Compare environmental protection efforts in different cities.'
          ]
        },
        {
          id: 'shanghai-waste-sorting',
          source: '上海垃圾分类双语科普',
          sourceUrl: 'https://search.bilibili.com/all?keyword=上海垃圾分类+英语',
          authority: '上海官方科普平台 / B站本土科普UP主',
          description: '垃圾分类知识双语科普',
          stageRange: [1, 4],
          type: 'mixed',
          links: [
            { label: '垃圾分类双语科普', url: 'https://search.bilibili.com/all?keyword=上海垃圾分类+英语', fallback: 'https://search.bilibili.com/all?keyword=waste+sorting+Shanghai', topic: '垃圾分类' }
          ],
          offlineNote: '需联网浏览',
          tags: ['环保', '垃圾分类', '上海', '双语'],
          thinkingPrompts: [
            'Compare waste sorting systems. What makes Shanghai\'s unique?',
            'Why is waste sorting important for our planet?'
          ]
        },
        {
          id: 'shanghai-architecture',
          source: '上海城市建筑双语科普',
          sourceUrl: 'https://search.bilibili.com/all?keyword=上海建筑+英语+科普',
          authority: '上海文旅平台 / B站本土科普UP主',
          description: '外滩建筑群、石库门、上海中心等本土建筑双语科普',
          stageRange: [2, 6],
          type: 'mixed',
          links: [
            { label: '外滩建筑群双语导览', url: 'https://search.bilibili.com/all?keyword=上海建筑+英语+科普', fallback: 'https://search.bilibili.com/all?keyword=Shanghai+architecture+kids', topic: '建筑' }
          ],
          offlineNote: '需联网浏览',
          tags: ['建筑', '文化', '上海', '双语'],
          thinkingPrompts: [
            'Which building in Shanghai do you think is the most interesting? Why?',
            'How does the architecture of the Bund reflect Shanghai\'s history?'
          ]
        }
      ]
    },
    parentChild: {
      id: 'parent-child',
      name: '亲子共创任务',
      icon: '👨‍👩‍👧',
      description: '「周末实验室」亲子模块，全部可免费打印、免费使用',
      color: '#00BCD4',
      items: [
        {
          id: 'easy-recipes',
          source: '英文简易食谱',
          sourceUrl: null,
          authority: '系统原创 + 公共领域免费素材',
          description: '英文学简易食谱，亲子共同制作',
          stageRange: [1, 6],
          type: 'printable',
          links: [
            { label: '🥪 三明治制作', url: null, offline: true, printable: 'printable/recipe_sandwich.pdf' },
            { label: '🥗 水果沙拉', url: null, offline: true, printable: 'printable/recipe_fruit_salad.pdf' },
            { label: '🍪 简易饼干', url: null, offline: true, printable: 'printable/recipe_cookies.pdf' },
            { label: '🥤 奶昔制作', url: null, offline: true, printable: 'printable/recipe_smoothie.pdf' }
          ],
          offlineNote: '可离线使用，系统内置模板',
          tags: ['食谱', '亲子', '动手', '可打印'],
          instructions: '在Sparky引导下，跟随英文食谱步骤，亲子共同完成制作'
        },
        {
          id: 'science-experiments',
          source: '家庭科学小实验',
          sourceUrl: null,
          authority: '系统原创 + 公共领域免费素材',
          description: '家庭科学小实验步骤英文说明',
          stageRange: [1, 6],
          type: 'printable',
          links: [
            { label: '🌋 火山爆发实验', url: null, offline: true, printable: 'printable/experiment_volcano.pdf' },
            { label: '🌈 彩虹密度柱', url: null, offline: true, printable: 'printable/experiment_rainbow.pdf' },
            { label: '🫧 自制泡泡液', url: null, offline: true, printable: 'printable/experiment_bubbles.pdf' },
            { label: '🧲 磁铁探索', url: null, offline: true, printable: 'printable/experiment_magnet.pdf' }
          ],
          offlineNote: '可离线使用，系统内置模板',
          tags: ['科学', '实验', '亲子', '可打印'],
          instructions: '在Sparky引导下，跟随英文实验步骤，亲子共同完成实验'
        },
        {
          id: 'city-exploration',
          source: '城市探索任务卡',
          sourceUrl: null,
          authority: '系统原创 + 公共领域免费素材',
          description: '城市探索任务卡，用英语记录发现',
          stageRange: [2, 6],
          type: 'printable',
          links: [
            { label: '🏙️ 城市建筑探索卡', url: null, offline: true, printable: 'printable/explore_architecture.pdf' },
            { label: '🌳 公园自然探索卡', url: null, offline: true, printable: 'printable/explore_nature.pdf' },
            { label: '🛒 超市英语探索卡', url: null, offline: true, printable: 'printable/explore_supermarket.pdf' },
            { label: '🏛️ 博物馆探索卡', url: null, offline: true, printable: 'printable/explore_museum.pdf' }
          ],
          offlineNote: '可离线使用，系统内置模板',
          tags: ['探索', '城市', '亲子', '可打印'],
          instructions: '带上任务卡，在城市中探索，用英语记录发现'
        }
      ]
    },
    techTools: {
      id: 'tech',
      name: '开源技术工具',
      icon: '🔧',
      description: '支撑系统功能实现，全部为开源/免费原生能力',
      color: '#607D8B',
      items: [
        {
          id: 'web-speech-api',
          source: 'Web Speech API',
          sourceUrl: 'https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API',
          authority: 'Chrome、Safari等主流浏览器原生API',
          description: '实现口语跟读的语音识别、发音评分',
          stageRange: [1, 6],
          type: 'tech',
          links: [],
          offlineNote: '部分浏览器支持离线语音识别',
          tags: ['语音识别', '发音评分', '免费原生', '隐私保护'],
          status: '已集成',
          features: ['口语跟读评分', '逐词发音对比', '0-100分评分']
        },
        {
          id: 'lottie',
          source: 'Lottie 动效库',
          sourceUrl: 'https://airbnb.io/lottie/',
          authority: '开源动画库（Airbnb）',
          description: '实现角色、场景、徽章、特效的轻量化动画',
          stageRange: [1, 6],
          type: 'tech',
          links: [],
          offlineNote: '动画文件预缓存，离线可用',
          tags: ['动画', '开源', '轻量化', '高性能'],
          status: '已集成',
          features: ['Sparky动画', '徽章解锁特效', '场景过渡动画']
        },
        {
          id: 'html5-css3',
          source: 'HTML5 + CSS3 技术栈',
          sourceUrl: null,
          authority: '通用开源Web技术',
          description: '构建跨端适配的前端页面',
          stageRange: [1, 6],
          type: 'tech',
          links: [],
          offlineNote: '纯前端技术，完全离线可用',
          tags: ['跨端', '响应式', 'PWA', '离线'],
          status: '已集成',
          features: ['iPad触控适配', 'PC端全功能', 'PWA离线缓存', 'Service Worker']
        }
      ]
    }
  };

  // ==== NEW: P1-#11 本地备用资源库（离线降级内容） ====
  var FALLBACK_CONTENT = {
    'shanghai-micro-school': {
      title: '上海微校（空中课堂）',
      summary: '沪教牛津版4A-7B全册同步课程，由上海市教委提供。核心知识点：名词单复数、一般现在时、情态动词can、比较级、现在完成时等，覆盖沪教版全部语法体系。',
      keyPoints: ['沪教牛津版教材同步', '上海市教委官方平台', '覆盖4A-7B全册', '含单元知识点精讲', '期末复习课'],
      offlineNote: '需联网观看官方课程，建议在有Wi-Fi时提前缓存学习进度'
    },
    'bilibili-oxford-animation': {
      title: 'B站沪教牛津英语课文动画',
      summary: '课文动画将教材内容可视化呈现，包含单词跟读、语法拆解、情景对话。每个单元知识点配置2-3个备用链接，确保链接失效时有替代方案。',
      keyPoints: ['动画化课文呈现', '单元单词带读跟读', '语法点可视化拆解', '情景对话演示', '备用链接防失效'],
      offlineNote: '需联网观看B站视频，建议提前下载B站APP并缓存相关视频'
    },
    'bilibili-exam-tutorial': {
      title: 'B站上海校内真题讲解',
      summary: '上海校内真题解析、易错题讲解视频。重点覆盖：选择题答题技巧、听力关键词捕捉、阅读定位方法、写作模板运用。',
      keyPoints: ['上海校内真题解析', '易错题专项讲解', '考试技巧总结', '答题方法指导'],
      offlineNote: '需联网观看B站视频'
    },
    'little-fox': {
      title: 'Little Fox 分级英语动画',
      summary: 'L1-L9难度分级英语动画，覆盖虚构故事与科普启蒙。L1-L2适合入门（单句/短篇故事），L3-L4适合进阶（系列/章节故事），L5+适合中高级。',
      keyPoints: ['L1-L9 九级难度递进', '虚构故事 + 科普启蒙', '纯正英语发音', '每级适配不同蓝思值', '官网部分内容免费'],
      offlineNote: '需联网观看，可提前在官网缓存部分免费内容'
    },
    'bbc-earth-kids': {
      title: 'BBC Earth Kids 科普短视频',
      summary: '自然、动物、地理类科普短视频，语言地道纯正。涵盖动物世界、海洋探索、自然奇观、地理探险四大主题，适合非虚构主题学习。',
      keyPoints: ['动物世界系列', '海洋探索系列', '自然奇观系列', '地理探险系列', '地道英式英语发音'],
      offlineNote: '需联网观看'
    },
    'disney-magic-english': {
      title: '迪士尼神奇英语',
      summary: '经典迪士尼片段改编的教学内容，共32集。生活化句型密集，适合口语跟读和情景角色扮演。建议配合影子跟读训练、角色扮演活动。',
      keyPoints: ['32集经典迪士尼改编', '生活化句型密集', '适合口语跟读', '角色扮演训练', '入门到进阶递进'],
      offlineNote: '需联网观看'
    },
    'oxford-owl': {
      title: 'Oxford Owl 牛津免费电子图书馆',
      summary: '牛津大学出版社官方免费专区，数百本牛津树系列分级电子书。L1-L3入门级有声书，L4-L6基础级，L7-L9进阶级，L10+高阶+科普。',
      keyPoints: ['牛津大学出版社官方', '数百本免费分级电子书', '配套原版音频', '虚构+科普双线', '需注册免费账号'],
      offlineNote: '需注册免费牛津账号，在线浏览电子书'
    },
    'nat-geo-kids': {
      title: 'National Geographic Kids 国家地理儿童版',
      summary: '官网免费科普文章与视频。涵盖动物、科学、历史、奇趣百科四大专栏，蓝思值覆盖400L-900L，适合非虚构阅读训练。',
      keyPoints: ['动物专栏 (400L-700L)', '科学专栏 (500L-800L)', '历史专栏 (500L-800L)', '奇趣百科 (400L-700L)', '官网免费公开'],
      offlineNote: '需联网阅读官网文章'
    },
    'starfall': {
      title: 'Starfall 免费启蒙板块',
      summary: '自然拼读、基础词汇、简单互动绘本。免费板块无需注册，包含ABCs字母与自然拼读、Learn to Read基础阅读、趣味阅读三大模块。',
      keyPoints: ['ABCs 字母与自然拼读', 'Learn to Read 基础阅读', '趣味互动绘本', '免费板块无需注册', '适合启蒙阶段'],
      offlineNote: '需联网互动，免费板块无需注册'
    },
    'quizlet-vocab': {
      title: 'Quizlet 共享词库',
      summary: '建议线下使用纸质闪卡替代：正面写英文单词，背面写中文释义+例句。也可以自己制作单词卡片，按单元分类，每天复习10-15张。',
      keyPoints: ['纸质闪卡替代方案', '正面英文 + 背面中文释义', '按单元分类整理', '每天复习10-15张', '可配合听写练习'],
      offlineNote: 'Quizlet需联网使用，离线时建议使用纸质闪卡替代'
    },
    'british-council-kids': {
      title: 'British Council LearnEnglish Kids',
      summary: '英国文化协会官方免费平台，分级语法游戏、听力练习、读写习题。对应CEFR A1-B1级别，匹配KET/PET能力要求。',
      keyPoints: ['Grammar Practice 语法练习', 'Listening 听力练习', 'Reading & Writing 读写练习', 'Fun & Games 趣味游戏', 'CEFR A1-B1 对应'],
      offlineNote: '需联网使用，完全免费'
    },
    'shanghai-astronomy': {
      title: '上海天文馆双语科普',
      summary: '天文知识双语科普，宇宙探索主题英语阅读。可以结合科幻作品讨论，培养科学兴趣和英语阅读能力。',
      keyPoints: ['天文知识双语科普', '宇宙探索主题', '上海天文馆官方平台', '培养科学兴趣'],
      offlineNote: '官网需联网浏览'
    },
    'shanghai-metro': {
      title: '上海地铁发展史双语内容',
      summary: '上海地铁从1993年1号线开通至今，已建成世界最大地铁网络。可以对比纽约、伦敦、东京地铁系统，学习城市交通相关英语表达。',
      keyPoints: ['上海地铁发展史', '世界最大地铁网络', '城市交通英语表达', '中外地铁对比'],
      offlineNote: '需联网浏览'
    },
    'shanghai-huangpu-river': {
      title: '黄浦江生态治理双语科普',
      summary: '黄浦江是上海的母亲河，经过多年生态治理，水质明显改善。苏州河治理同样是上海环境工程的典范。',
      keyPoints: ['黄浦江生态治理历程', '苏州河治理工程', '环境主题英语表达', '生态保护意识'],
      offlineNote: '需联网浏览'
    },
    'shanghai-waste-sorting': {
      title: '上海垃圾分类双语科普',
      summary: '上海自2019年7月实施垃圾分类，分为可回收物、有害垃圾、湿垃圾、干垃圾四类。可以用英语描述分类规则。',
      keyPoints: ['四类垃圾分类标准', '上海垃圾分类法规', '环保主题英语', '国际对比'],
      offlineNote: '需联网浏览'
    },
    'shanghai-architecture': {
      title: '上海城市建筑双语科普',
      summary: '外滩万国建筑群汇集了52幢风格各异的大楼，石库门是上海特有的民居形式，上海中心大厦是中国第一高楼。',
      keyPoints: ['外滩万国建筑群', '石库门民居特色', '上海中心大厦', '建筑风格英语描述'],
      offlineNote: '需联网浏览'
    },
    'easy-recipes': {
      title: '英文简易食谱',
      summary: '亲子共同制作简单美食，学习食材词汇和步骤表达。三明治、水果沙拉、简易饼干、奶昔制作，全部可打印使用。',
      keyPoints: ['食材英文词汇', '步骤指令表达', '亲子互动', '可打印模板'],
      offlineNote: '系统内置模板，可离线使用'
    },
    'science-experiments': {
      title: '家庭科学小实验',
      summary: '家庭科学小实验步骤英文说明，边做实验边学英语。火山爆发、彩虹密度柱、自制泡泡液、磁铁探索。',
      keyPoints: ['科学实验步骤英文', '科普词汇学习', '亲子动手实践', '可打印模板'],
      offlineNote: '系统内置模板，可离线使用'
    },
    'city-exploration': {
      title: '城市探索任务卡',
      summary: '带上任务卡在城市中探索，用英语记录发现。城市建筑、公园自然、超市英语、博物馆探索四大主题。',
      keyPoints: ['城市探索英语记录', '观察力培养', '表达能力训练', '可打印模板'],
      offlineNote: '系统内置模板，可离线使用'
    }
  };

  // =======================================================================
  // 构建 RESOURCES 对象（附加方法）
  // =======================================================================
  function buildResources(data) {
    var R = Object.assign({}, data);

    R.getAllCategories = function () {
      return [
        this.textbookSync,
        this.gradedListening,
        this.gradedReading,
        this.vocabGrammar,
        this.shanghaiLocal,
        this.parentChild,
        this.techTools
      ];
    };

    R.getResourcesByStage = function (stage) {
      var result = [];
      var cats = this.getAllCategories();
      cats.forEach(function (cat) {
        var filteredItems = cat.items.filter(function (item) {
          return item.stageRange[0] <= stage && item.stageRange[1] >= stage;
        });
        if (filteredItems.length > 0) {
          var catCopy = {};
          var catKeys = Object.keys(cat);
          for (var i = 0; i < catKeys.length; i++) {
            catCopy[catKeys[i]] = cat[catKeys[i]];
          }
          catCopy.items = filteredItems;
          result.push(catCopy);
        }
      });
      return result;
    };

    R.getStats = function () {
      var totalItems = 0;
      var totalLinks = 0;
      var cats = this.getAllCategories();
      cats.forEach(function (cat) {
        totalItems += cat.items.length;
        cat.items.forEach(function (item) {
          totalLinks += item.links.length;
        });
      });
      return {
        categories: cats.length,
        totalItems: totalItems,
        totalLinks: totalLinks,
        offlineItems: cats.reduce(function (sum, cat) {
          return sum + cat.items.filter(function (i) {
            return i.type === 'printable' || i.type === 'tech';
          }).length;
        }, 0)
      };
    };

    R.checkOnlineStatus = function () {
      return navigator.onLine !== false;
    };

    R.getOfflineStatus = function (item) {
      if (item.type === 'printable') return { available: true, icon: '📄', label: '可离线使用' };
      if (item.type === 'tech') return { available: true, icon: '⚙️', label: '已集成可用' };
      if (navigator.onLine === false) return { available: false, icon: '🔌', label: '需要联网' };
      return { available: true, icon: '🌐', label: '需要联网' };
    };

    // ==== NEW: P1-#10 增强链接健康监控 ====
    R.checkLinks = function (forceCheck) {
      var CHECK_KEY = 'elite_english_link_check';
      var REPORT_KEY = 'elite_english_link_report';
      var BROKEN_KEY = 'elite_english_broken_links';
      var CHECK_INTERVAL = 7 * 24 * 60 * 60 * 1000; // 7 days
      var self = this;

      if (!forceCheck) {
        try {
          var lastCheck = JSON.parse(localStorage.getItem(CHECK_KEY) || '{}');
          if (lastCheck.timestamp && (Date.now() - lastCheck.timestamp) < CHECK_INTERVAL) {
            console.log('[Resources] 链接检测跳过（距上次检测不足7天）');
            return;
          }
        } catch(e) {}
      }

      console.log('[Resources] 开始检测资源链接有效性...');
      var results = { timestamp: Date.now(), dead: [], live: 0, total: 0, unknown: 0 };
      var cats = this.getAllCategories();
      var promises = [];

      cats.forEach(function(cat) {
        cat.items.forEach(function(item) {
          if (item.links) {
            item.links.forEach(function(link) {
              if (link.url) {
                results.total++;
                var p = new Promise(function(resolve) {
                  var controller = new AbortController();
                  var timeout = setTimeout(function() { controller.abort(); }, 5000);
                  fetch(link.url, { method: 'HEAD', mode: 'no-cors', signal: controller.signal })
                    .then(function() { clearTimeout(timeout); results.live++; resolve(); })
                    .catch(function() {
                      clearTimeout(timeout);
                      results.dead.push({ url: link.url, label: link.label, firstSeen: Date.now() });
                      resolve();
                    });
                });
                promises.push(p);
              }
            });
          }
        });
      });

      Promise.all(promises).then(function() {
        // 合并历史死链数据
        var oldBroken = {};
        try {
          var stored = JSON.parse(localStorage.getItem(BROKEN_KEY) || '{}');
          oldBroken = stored;
        } catch(e) {}

        // 更新死链记录（保留首次发现时间）
        var now = Date.now();
        var deadUrls = {};
        results.dead.forEach(function(entry) {
          if (oldBroken[entry.url]) {
            deadUrls[entry.url] = { firstSeen: oldBroken[entry.url].firstSeen, lastSeen: now, label: entry.label };
          } else {
            deadUrls[entry.url] = { firstSeen: now, lastSeen: now, label: entry.label };
          }
        });

        // 标记已恢复的链接（之前死但现在活了）
        var recovered = [];
        Object.keys(oldBroken).forEach(function(url) {
          if (!deadUrls[url]) {
            recovered.push(url);
          }
        });

        // 自动移除失效超过7天的链接
        var removed = [];
        Object.keys(deadUrls).forEach(function(url) {
          if (now - deadUrls[url].firstSeen > 7 * 24 * 60 * 60 * 1000) {
            removed.push(url);
            self.removeDeadLink(url);
            delete deadUrls[url];
          }
        });

        localStorage.setItem(BROKEN_KEY, JSON.stringify(deadUrls));
        localStorage.setItem(CHECK_KEY, JSON.stringify({
          timestamp: now,
          total: results.total,
          live: results.live,
          dead: Object.keys(deadUrls).length,
          unknown: results.unknown,
          recovered: recovered.length,
          removed: removed.length
        }));

        // 生成周报
        self.generateWeeklyReport(results, deadUrls, recovered, removed);

        console.log('[Resources] 链接检测完成: ' + results.live + '/' + results.total + ' 可用, ' + Object.keys(deadUrls).length + ' 失效');
        if (Object.keys(deadUrls).length > 0) {
          console.warn('[Resources] 失效链接:', Object.keys(deadUrls));
        }
        if (removed.length > 0) {
          console.warn('[Resources] 已自动移除 ' + removed.length + ' 个长期失效链接');
        }
      });
    };

    // ==== NEW: P1-#10 生成周报 ====
    R.generateWeeklyReport = function(results, deadUrls, recovered, removed) {
      var REPORT_KEY = 'elite_english_link_weekly_reports';
      var report = {
        date: new Date().toISOString().split('T')[0],
        total: results.total,
        alive: results.live,
        dead: Object.keys(deadUrls).length,
        unknown: results.unknown || 0,
        recovered: recovered.length,
        removed: removed.length,
        deadUrls: deadUrls,
        recoveredUrls: recovered,
        removedUrls: removed
      };

      try {
        var reports = JSON.parse(localStorage.getItem(REPORT_KEY) || '[]');
        reports.push(report);
        // 保留最近12周
        if (reports.length > 12) reports = reports.slice(-12);
        localStorage.setItem(REPORT_KEY, JSON.stringify(reports));
        console.log('[Resources] 周报已生成并存储');
      } catch(e) {
        console.warn('[Resources] 周报存储失败:', e.message);
      }
    };

    // ==== NEW: P1-#10 获取链接健康报告 ====
    R.getLinkHealthReport = function() {
      var CHECK_KEY = 'elite_english_link_check';
      var BROKEN_KEY = 'elite_english_broken_links';
      var REPORT_KEY = 'elite_english_link_weekly_reports';

      var lastCheck = {};
      try { lastCheck = JSON.parse(localStorage.getItem(CHECK_KEY) || '{}'); } catch(e) {}

      var broken = {};
      try { broken = JSON.parse(localStorage.getItem(BROKEN_KEY) || '{}'); } catch(e) {}

      var weeklyReports = [];
      try { weeklyReports = JSON.parse(localStorage.getItem(REPORT_KEY) || '[]'); } catch(e) {}

      return {
        total: lastCheck.total || 0,
        alive: lastCheck.live || 0,
        dead: lastCheck.dead || 0,
        unknown: lastCheck.unknown || 0,
        lastChecked: lastCheck.timestamp || null,
        brokenLinks: broken,
        weeklyReports: weeklyReports
      };
    };

    // ==== NEW: P1-#10 获取单个链接健康状态 ====
    R.getLinkHealthStatus = function(url) {
      var BROKEN_KEY = 'elite_english_broken_links';
      try {
        var broken = JSON.parse(localStorage.getItem(BROKEN_KEY) || '{}');
        if (broken[url]) {
          var daysDead = Math.floor((Date.now() - broken[url].firstSeen) / (1000 * 60 * 60 * 24));
          if (daysDead >= 7) return { status: 'red', label: '已失效', days: daysDead, icon: '🔴' };
          if (daysDead >= 3) return { status: 'orange', label: '可能存在异常', days: daysDead, icon: '🟠' };
          return { status: 'orange', label: '近期失效', days: daysDead, icon: '🟡' };
        }
        return { status: 'green', label: '正常', icon: '🟢' };
      } catch(e) {
        return { status: 'unknown', label: '未知', icon: '⚪' };
      }
    };

    // ==== NEW: P1-#10 手动报告失效链接 ====
    R.reportBrokenLink = function(url, label) {
      var BROKEN_KEY = 'elite_english_broken_links';
      var now = Date.now();
      try {
        var broken = JSON.parse(localStorage.getItem(BROKEN_KEY) || '{}');
        if (broken[url]) {
          broken[url].lastSeen = now;
          broken[url].reportCount = (broken[url].reportCount || 0) + 1;
        } else {
          broken[url] = { firstSeen: now, lastSeen: now, label: label || '', reportCount: 1 };
        }
        localStorage.setItem(BROKEN_KEY, JSON.stringify(broken));
        console.log('[Resources] 已报告失效链接: ' + url);
        return { success: true, url: url };
      } catch(e) {
        console.warn('[Resources] 报告失效链接失败:', e.message);
        return { success: false, error: e.message };
      }
    };

    // ==== NEW: P1-#10 移除失效链接 ====
    R.removeDeadLink = function(url) {
      var cats = this.getAllCategories();
      var removed = false;
      cats.forEach(function(cat) {
        cat.items.forEach(function(item) {
          if (item.links) {
            var before = item.links.length;
            item.links = item.links.filter(function(link) {
              return link.url !== url;
            });
            if (item.links.length < before) removed = true;
          }
        });
      });
      if (removed) {
        console.log('[Resources] 已移除失效链接: ' + url);
      }
      return removed;
    };

    // ==== NEW: P1-#9 获取资源按单元过滤 ====
    R.getResourcesByUnit = function(unitId) {
      // unitId 格式如 "4A_U1", "5B_U3" 等
      // stageMapping: { 1: ["4A_U1", "4A_U2", ...], 2: [...], ... }
      if (!unitId) return this.getAllCategories();

      // 提取阶段信息
      var gradePart = unitId.substring(0, 2); // "4A", "5B", etc.
      var unitNum = parseInt(unitId.split('_U')[1], 10); // 1, 2, 3, ...

      var result = [];
      var cats = this.getAllCategories();
      cats.forEach(function (cat) {
        var filteredItems = cat.items.filter(function (item) {
          // 首先检查 stageMapping
          if (item.stageMapping) {
            for (var stage in item.stageMapping) {
              if (item.stageMapping.hasOwnProperty(stage)) {
                var units = item.stageMapping[stage];
                if (units.indexOf(unitId) !== -1) return true;
              }
            }
          }
          // 回退到 stageRange 逻辑
          if (item.stageRange) {
            // 根据 unitId 推断 stage
            var stage = getStageFromUnitId(unitId);
            if (stage && item.stageRange[0] <= stage && item.stageRange[1] >= stage) {
              return true;
            }
          }
          return false;
        });

        if (filteredItems.length > 0) {
          var catCopy = {};
          var catKeys = Object.keys(cat);
          for (var i = 0; i < catKeys.length; i++) {
            catCopy[catKeys[i]] = cat[catKeys[i]];
          }
          catCopy.items = filteredItems;
          result.push(catCopy);
        }
      });
      return result;
    };

    // ==== NEW: P1-#9 辅助：根据 unitId 推断阶段 ====
    function getStageFromUnitId(unitId) {
      var stageMap = {
        '4A_U1': 1, '4A_U2': 1, '4A_U3': 1, '4A_U4': 1, '4A_U5': 1, '4A_U6': 1,
        '4B_U1': 2, '4B_U2': 2, '4B_U3': 2, '4B_U4': 2, '4B_U5': 2, '4B_U6': 2,
        '5A_U1': 3, '5A_U2': 3, '5A_U3': 3, '5A_U4': 3, '5A_U5': 3, '5A_U6': 3,
        '5A_U7': 3, '5A_U8': 3, '5A_U9': 3, '5A_U10': 3, '5A_U11': 3, '5A_U12': 3,
        '5B_U1': 4, '5B_U2': 4, '5B_U3': 4, '5B_U4': 4, '5B_U5': 4, '5B_U6': 4,
        '5B_U7': 4, '5B_U8': 4, '5B_U9': 4, '5B_U10': 4, '5B_U11': 4, '5B_U12': 4,
        '6A_U1': 5, '6A_U2': 5, '6A_U3': 5, '6A_U4': 5, '6A_U5': 5, '6A_U6': 5,
        '6A_U7': 5, '6A_U8': 5, '6A_U9': 5, '6A_U10': 5, '6A_U11': 5, '6A_U12': 5,
        '6B_U1': 6, '6B_U2': 6, '6B_U3': 6, '6B_U4': 6, '6B_U5': 6, '6B_U6': 6,
        '6B_U7': 6, '6B_U8': 6, '6B_U9': 6, '6B_U10': 6, '6B_U11': 6, '6B_U12': 6
      };
      return stageMap[unitId] || null;
    }

    // 更新 getResourcesByStage 以支持 stageMapping（向后兼容）
    var originalGetByStage = R.getResourcesByStage;
    R.getResourcesByStage = function (stage) {
      var result = [];
      var cats = this.getAllCategories();
      cats.forEach(function (cat) {
        var filteredItems = cat.items.filter(function (item) {
          // 优先使用 stageMapping
          if (item.stageMapping && item.stageMapping[stage]) {
            return item.stageMapping[stage].length > 0;
          }
          // 回退到 stageRange
          if (item.stageRange) {
            return item.stageRange[0] <= stage && item.stageRange[1] >= stage;
          }
          return false;
        });
        if (filteredItems.length > 0) {
          var catCopy = {};
          var catKeys = Object.keys(cat);
          for (var i = 0; i < catKeys.length; i++) {
            catCopy[catKeys[i]] = cat[catKeys[i]];
          }
          catCopy.items = filteredItems;
          result.push(catCopy);
        }
      });
      return result;
    };

    // ==== NEW: P1-#8 缓存资源数据到 IndexedDB ====
    R.cacheResourceData = function() {
      var self = this;
      var DB_NAME = 'EliteEnglishResourceDB';
      var STORE_NAME = 'resourceCache';
      var CACHE_VERSION = 1;

      function openDB() {
        return new Promise(function(resolve, reject) {
          if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB not available'));
            return;
          }
          var request = indexedDB.open(DB_NAME, CACHE_VERSION);
          request.onupgradeneeded = function(e) {
            var db = e.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
              var store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
              store.createIndex('type', 'type', { unique: false });
              store.createIndex('category', 'category', { unique: false });
            }
          };
          request.onsuccess = function(e) { resolve(e.target.result); };
          request.onerror = function(e) { reject(e.target.error); };
        });
      }

      function storeResourceData(db, data) {
        return new Promise(function(resolve, reject) {
          var tx = db.transaction(STORE_NAME, 'readwrite');
          var store = tx.objectStore(STORE_NAME);
          // 存储元数据
          store.put({ id: '_meta', type: 'meta', data: { timestamp: Date.now(), version: CACHE_VERSION } });
          // 存储每个分类
          var cats = self.getAllCategories();
          cats.forEach(function(cat) {
            cat.items.forEach(function(item) {
              store.put({
                id: item.id,
                type: 'resource',
                category: cat.id,
                data: item
              });
            });
          });
          tx.oncomplete = function() { resolve(true); };
          tx.onerror = function(e) { reject(e.target.error); };
        });
      }

      function loadResourceData(db) {
        return new Promise(function(resolve, reject) {
          var tx = db.transaction(STORE_NAME, 'readonly');
          var store = tx.objectStore(STORE_NAME);
          var request = store.getAll();
          request.onsuccess = function() {
            var all = request.result || [];
            var meta = all.find(function(r) { return r.id === '_meta'; });
            var resources = all.filter(function(r) { return r.type === 'resource'; });
            resolve({ meta: meta ? meta.data : null, resources: resources, count: resources.length });
          };
          request.onerror = function(e) { reject(e.target.error); };
        });
      }

      // 存储到 IndexedDB
      openDB().then(function(db) {
        return storeResourceData(db, self).then(function() {
          db.close();
          console.log('[Resources] 资源数据已缓存到 IndexedDB (' + self.getAllCategories().reduce(function(s, c) { return s + c.items.length; }, 0) + ' items)');
        });
      }).catch(function(err) {
        console.warn('[Resources] IndexedDB 缓存失败（可能离线）:', err.message);
      });
    };

    // ==== NEW: P1-#8 从 IndexedDB 加载离线资源 ====
    R.loadCachedResources = function() {
      var DB_NAME = 'EliteEnglishResourceDB';
      var STORE_NAME = 'resourceCache';

      return new Promise(function(resolve, reject) {
        if (typeof indexedDB === 'undefined') {
          reject(new Error('IndexedDB not available'));
          return;
        }
        var request = indexedDB.open(DB_NAME, 1);
        request.onsuccess = function(e) {
          var db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.close();
            reject(new Error('No cached data'));
            return;
          }
          var tx = db.transaction(STORE_NAME, 'readonly');
          var store = tx.objectStore(STORE_NAME);
          var getAll = store.getAll();
          getAll.onsuccess = function() {
            var all = getAll.result || [];
            var meta = all.find(function(r) { return r.id === '_meta'; });
            var resources = all.filter(function(r) { return r.type === 'resource'; });
            db.close();
            resolve({ meta: meta ? meta.data : null, resources: resources, count: resources.length });
          };
          getAll.onerror = function() {
            db.close();
            reject(getAll.error);
          };
        };
        request.onerror = function(e) {
          reject(e.target.error);
        };
      });
    };

    // ==== NEW: P1-#8 检查资源是否已缓存 ====
    R.isResourceCached = function(resourceId) {
      var DB_NAME = 'EliteEnglishResourceDB';
      var STORE_NAME = 'resourceCache';

      return new Promise(function(resolve) {
        if (typeof indexedDB === 'undefined') {
          resolve(false);
          return;
        }
        var request = indexedDB.open(DB_NAME, 1);
        request.onsuccess = function(e) {
          var db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.close();
            resolve(false);
            return;
          }
          var tx = db.transaction(STORE_NAME, 'readonly');
          var store = tx.objectStore(STORE_NAME);
          var getReq = store.get(resourceId);
          getReq.onsuccess = function() {
            db.close();
            resolve(!!getReq.result);
          };
          getReq.onerror = function() {
            db.close();
            resolve(false);
          };
        };
        request.onerror = function() { resolve(false); };
      });
    };

    // ==== NEW: P1-#11 获取资源离线备用内容 ====
    R.getFallbackContent = function(resourceId) {
      if (FALLBACK_CONTENT[resourceId]) {
        return FALLBACK_CONTENT[resourceId];
      }
      // 通用回退
      return {
        title: '资源暂时不可用',
        summary: '该资源需要联网访问。请在有网络连接时重试，或查看其他可离线使用的资源。',
        keyPoints: ['请检查网络连接', '可尝试其他离线资源'],
        offlineNote: '当前处于离线状态'
      };
    };

    // ==== NEW: P1-#11 安全打开资源链接（带离线回退） ====
    R.openResourceLink = function(resourceId, linkUrl) {
      var isOnline = navigator.onLine !== false;
      if (!isOnline || !linkUrl) {
        var fallback = this.getFallbackContent(resourceId);
        return { offline: true, fallback: fallback };
      }
      // 在线时尝试打开
      try {
        window.open(linkUrl, '_blank');
        return { offline: false, url: linkUrl };
      } catch(e) {
        var fb = this.getFallbackContent(resourceId);
        return { offline: true, fallback: fb, error: e.message };
      }
    };

    // ==== NEW: P1-#6 单元综合测验生成器 ====
    R.UnitQuizGenerator = {
      // 为指定单元生成10题混合测验
      generate: function(unitId, unitTitle, words) {
        var quiz = {
          unitId: unitId,
          unitTitle: unitTitle || '',
          generatedAt: new Date().toISOString(),
          questions: []
        };

        // 3 词汇题
        quiz.questions = quiz.questions.concat(this._generateVocabQuestions(words, 3));
        // 2 语法题
        quiz.questions = quiz.questions.concat(this._generateGrammarQuestions(unitId, 2));
        // 2 阅读题
        quiz.questions = quiz.questions.concat(this._generateReadingQuestions(unitId, 2));
        // 1 听力题
        quiz.questions = quiz.questions.concat(this._generateListeningQuestions(unitId, 1));
        // 1 写作题
        quiz.questions = quiz.questions.concat(this._generateWritingQuestions(unitId, 1));
        // 1 口语题
        quiz.questions = quiz.questions.concat(this._generateSpeakingQuestions(unitId, 1));

        return quiz;
      },

      _generateVocabQuestions: function(words, count) {
        var questions = [];
        var pool = (words || []).slice(0);
        for (var i = 0; i < count && pool.length > 0; i++) {
          var idx = Math.floor(Math.random() * pool.length);
          var word = pool.splice(idx, 1)[0];
          questions.push({
            type: 'vocabulary',
            question: '"' + word.en + '" 的中文意思是？',
            options: [word.zh, pool.length > 0 ? pool[0].zh : '不确定', pool.length > 1 ? pool[1].zh : '不知道', '以上都不是'],
            answer: 0,
            hint: word.pos || ''
          });
        }
        return questions;
      },

      _generateGrammarQuestions: function(unitId, count) {
        var grammarPool = [
          { q: 'She ___ to school every day.', opts: ['go', 'goes', 'going', 'went'], ans: 1, hint: '一般现在时三单' },
          { q: 'There ___ a book on the desk.', opts: ['is', 'are', 'am', 'be'], ans: 0, hint: 'There be 句型' },
          { q: 'I ___ my homework yesterday.', opts: ['do', 'does', 'did', 'doing'], ans: 2, hint: '一般过去时' },
          { q: 'They are ___ football now.', opts: ['play', 'plays', 'played', 'playing'], ans: 3, hint: '现在进行时' },
          { q: 'This is ___ interesting book.', opts: ['a', 'an', 'the', '/'], ans: 1, hint: '冠词' },
          { q: '___ you like some tea?', opts: ['Do', 'Would', 'Are', 'Is'], ans: 1, hint: '情态动词' },
          { q: 'She can ___ English well.', opts: ['speaks', 'spoke', 'speak', 'speaking'], ans: 2, hint: '情态动词后接原形' },
          { q: 'My brother is ___ than me.', opts: ['tall', 'taller', 'tallest', 'more tall'], ans: 1, hint: '比较级' }
        ];
        var selected = [];
        for (var i = 0; i < count; i++) {
          var idx = Math.floor(Math.random() * grammarPool.length);
          var g = grammarPool[idx];
          selected.push({
            type: 'grammar',
            question: g.q,
            options: g.opts,
            answer: g.ans,
            hint: g.hint
          });
        }
        return selected;
      },

      _generateReadingQuestions: function(unitId, count) {
        var passages = [
          { text: 'Tom is a student. He gets up at 7:00 every morning. He goes to school by bus. He likes English and math. After school, he plays football with his friends.', q: 'How does Tom go to school?', opts: ['By bus', 'On foot', 'By bike', 'By car'], ans: 0 },
          { text: 'Lucy has a pet dog. Its name is Bobby. Bobby is white and brown. It likes to play with a ball. Lucy walks Bobby every evening.', q: 'What color is Bobby?', opts: ['Black', 'White and brown', 'Gray', 'Yellow'], ans: 1 }
        ];
        var selected = [];
        for (var i = 0; i < count; i++) {
          var idx = Math.floor(Math.random() * passages.length);
          var p = passages[idx];
          selected.push({
            type: 'reading',
            passage: p.text,
            question: p.q,
            options: p.opts,
            answer: p.ans,
            hint: '仔细阅读短文，找出相关信息'
          });
        }
        return selected;
      },

      _generateListeningQuestions: function(unitId, count) {
        return [{
          type: 'listening',
          question: '请听录音并回答：What is the speaker talking about?',
          options: ['School life', 'Weekend plans', 'Family members', 'Weather'],
          answer: 0,
          hint: '注意关键词：school, class, teacher',
          audioNote: '请使用系统语音朗读功能播放听力内容'
        }];
      },

      _generateWritingQuestions: function(unitId, count) {
        return [{
          type: 'writing',
          question: '请用英语写3-5句话介绍你自己或你的家庭。',
          answer: 'open',
          hint: '可以包括：姓名、年龄、爱好、家庭成员',
          scoringGuide: '语法正确 (40%)，词汇丰富 (30%)，内容完整 (30%)'
        }];
      },

      _generateSpeakingQuestions: function(unitId, count) {
        return [{
          type: 'speaking',
          question: '请用英语朗读以下句子，注意发音和语调。',
          content: 'My name is Tom. I am ten years old. I like playing football with my friends.',
          hint: '注意单词发音和句子语调，录音后对比标准发音',
          useWebSpeech: true
        }];
      },

      // 存储测验到 IndexedDB
      saveQuiz: function(quiz) {
        var DB_NAME = 'EliteEnglishQuizDB';
        return new Promise(function(resolve, reject) {
          if (typeof indexedDB === 'undefined') {
            // 回退到 localStorage
            try {
              var quizzes = JSON.parse(localStorage.getItem('elite_english_quizzes') || '{}');
              quizzes[quiz.unitId] = quiz;
              localStorage.setItem('elite_english_quizzes', JSON.stringify(quizzes));
              resolve(true);
            } catch(e) { reject(e); }
            return;
          }
          var request = indexedDB.open(DB_NAME, 1);
          request.onupgradeneeded = function(e) {
            var db = e.target.result;
            if (!db.objectStoreNames.contains('quizzes')) {
              db.createObjectStore('quizzes', { keyPath: 'unitId' });
            }
            if (!db.objectStoreNames.contains('results')) {
              var store = db.createObjectStore('results', { keyPath: 'id', autoIncrement: true });
              store.createIndex('unitId', 'unitId', { unique: false });
            }
          };
          request.onsuccess = function(e) {
            var db = e.target.result;
            var tx = db.transaction('quizzes', 'readwrite');
            var store = tx.objectStore('quizzes');
            store.put(quiz);
            tx.oncomplete = function() { db.close(); resolve(true); };
            tx.onerror = function() { db.close(); reject(tx.error); };
          };
          request.onerror = function(e) { reject(e.target.error); };
        });
      },

      // 获取测验结果
      getQuizResults: function(unitId) {
        var DB_NAME = 'EliteEnglishQuizDB';
        return new Promise(function(resolve) {
          if (typeof indexedDB === 'undefined') {
            try {
              var results = JSON.parse(localStorage.getItem('elite_english_quiz_results') || '{}');
              resolve(unitId ? (results[unitId] || []) : results);
            } catch(e) { resolve({}); }
            return;
          }
          var request = indexedDB.open(DB_NAME, 1);
          request.onsuccess = function(e) {
            var db = e.target.result;
            if (!db.objectStoreNames.contains('results')) {
              db.close();
              resolve(unitId ? [] : {});
              return;
            }
            var tx = db.transaction('results', 'readonly');
            var store = tx.objectStore('results');
            var getAll = store.getAll();
            getAll.onsuccess = function() {
              db.close();
              var all = getAll.result || [];
              if (unitId) {
                resolve(all.filter(function(r) { return r.unitId === unitId; }));
              } else {
                var grouped = {};
                all.forEach(function(r) {
                  if (!grouped[r.unitId]) grouped[r.unitId] = [];
                  grouped[r.unitId].push(r);
                });
                resolve(grouped);
              }
            };
            getAll.onerror = function() { db.close(); resolve(unitId ? [] : {}); };
          };
          request.onerror = function() { resolve(unitId ? [] : {}); };
        });
      },

      // 保存测验成绩
      saveQuizResult: function(result) {
        var DB_NAME = 'EliteEnglishQuizDB';
        return new Promise(function(resolve, reject) {
          if (typeof indexedDB === 'undefined') {
            try {
              var results = JSON.parse(localStorage.getItem('elite_english_quiz_results') || '{}');
              if (!results[result.unitId]) results[result.unitId] = [];
              results[result.unitId].push(result);
              localStorage.setItem('elite_english_quiz_results', JSON.stringify(results));
              resolve(true);
            } catch(e) { reject(e); }
            return;
          }
          var request = indexedDB.open(DB_NAME, 1);
          request.onsuccess = function(e) {
            var db = e.target.result;
            if (!db.objectStoreNames.contains('results')) {
              db.close();
              reject(new Error('No results store'));
              return;
            }
            var tx = db.transaction('results', 'readwrite');
            var store = tx.objectStore('results');
            store.add(result);
            tx.oncomplete = function() { db.close(); resolve(true); };
            tx.onerror = function() { db.close(); reject(tx.error); };
          };
          request.onerror = function(e) { reject(e.target.error); };
        });
      }
    };

    // ==== NEW: P1-#7 阶段闯关测试生成器 ====
    R.StageExamGenerator = {
      // 6个阶段的考试定义
      _examDefs: {
        1: { name: '魔法森林阶段测试', description: '覆盖4A全部内容，基础词汇语法综合测试' },
        2: { name: '海洋王国阶段测试', description: '覆盖4B全部内容，听说读写综合测试' },
        3: { name: '太空基地阶段测试', description: '覆盖5A全部内容，语法进阶测试' },
        4: { name: '未来城市阶段测试', description: '覆盖5B全部内容，综合能力测试' },
        5: { name: '地球秘境阶段测试', description: '覆盖6A全部内容，阅读理解进阶测试' },
        6: { name: '初中预备岛阶段测试', description: '覆盖6B-7A全部内容，中考预备测试' }
      },

      PASSING_SCORE: 80,

      // 生成阶段考试（20题，6种题型混合）
      generate: function(stage) {
        var examDef = this._examDefs[stage] || { name: 'Stage ' + stage + ' Exam', description: '' };
        var exam = {
          stage: stage,
          name: examDef.name,
          description: examDef.description,
          passingScore: this.PASSING_SCORE,
          totalQuestions: 20,
          generatedAt: new Date().toISOString(),
          questions: []
        };

        // 5 听力题
        exam.questions = exam.questions.concat(this._genListeningQ(stage, 5));
        // 5 语法题
        exam.questions = exam.questions.concat(this._genGrammarQ(stage, 5));
        // 5 阅读题
        exam.questions = exam.questions.concat(this._genReadingQ(stage, 5));
        // 3 写作题
        exam.questions = exam.questions.concat(this._genWritingQ(stage, 3));
        // 2 口语题
        exam.questions = exam.questions.concat(this._genSpeakingQ(stage, 2));

        return exam;
      },

      _genListeningQ: function(stage, count) {
        var pool = [
          { q: '听录音，选择正确的答句', opts: ['Yes, I do.', 'Yes, I am.', 'Yes, I can.', 'Yes, I did.'], ans: 0 },
          { q: 'What time does the speaker get up?', opts: ['6:00', '6:30', '7:00', '7:30'], ans: 2 },
          { q: 'How is the weather today?', opts: ['Sunny', 'Rainy', 'Cloudy', 'Snowy'], ans: 0 },
          { q: 'Where are they going?', opts: ['School', 'Park', 'Library', 'Supermarket'], ans: 1 },
          { q: 'What does the speaker want to eat?', opts: ['Pizza', 'Sandwich', 'Noodles', 'Rice'], ans: 1 }
        ];
        var selected = [];
        for (var i = 0; i < count; i++) {
          var idx = Math.floor(Math.random() * pool.length);
          var p = pool[idx];
          selected.push({
            type: 'listening',
            question: p.q,
            options: p.opts,
            answer: p.ans,
            audioNote: '请使用语音朗读功能播放听力内容'
          });
        }
        return selected;
      },

      _genGrammarQ: function(stage, count) {
        var grammarByStage = {
          1: [
            { q: 'She ___ a student.', opts: ['am', 'is', 'are', 'be'], ans: 1 },
            { q: 'There ___ many books on the desk.', opts: ['is', 'are', 'am', 'be'], ans: 1 },
            { q: 'I can ___ English.', opts: ['speak', 'speaks', 'speaking', 'spoke'], ans: 0 },
            { q: '___ is your name?', opts: ['What', 'Who', 'Where', 'When'], ans: 0 },
            { q: 'She ___ to school by bus.', opts: ['go', 'goes', 'going', 'went'], ans: 1 }
          ],
          2: [
            { q: 'I ___ reading books.', opts: ['like', 'likes', 'liking', 'liked'], ans: 0 },
            { q: 'An elephant is ___ than a cat.', opts: ['big', 'bigger', 'biggest', 'more big'], ans: 1 },
            { q: 'I ___ going to visit my grandma.', opts: ['am', 'is', 'are', 'be'], ans: 0 },
            { q: '___ spring, flowers bloom.', opts: ['At', 'On', 'In', 'For'], ans: 2 },
            { q: 'Put ___ your coat. It\'s cold.', opts: ['on', 'off', 'up', 'down'], ans: 0 }
          ],
          3: [
            { q: 'My birthday is ___ May 1st.', opts: ['at', 'on', 'in', 'for'], ans: 1 },
            { q: 'I want to ___ a doctor.', opts: ['is', 'am', 'be', 'are'], ans: 2 },
            { q: 'She ___ her homework yesterday.', opts: ['do', 'does', 'did', 'doing'], ans: 2 },
            { q: 'You ___ not touch the plug.', opts: ['must', 'can', 'will', 'do'], ans: 0 },
            { q: 'Water ___ ice when it freezes.', opts: ['become', 'becomes', 'became', 'becoming'], ans: 1 }
          ],
          4: [
            { q: 'Tidy ___ your room!', opts: ['up', 'on', 'off', 'in'], ans: 0 },
            { q: 'Robots ___ help us in the future.', opts: ['will', 'did', 'do', 'are'], ans: 0 },
            { q: 'I ___ read this book before.', opts: ['has', 'have', 'had', 'having'], ans: 1 },
            { q: 'You ___ see a doctor.', opts: ['should', 'will', 'can', 'do'], ans: 0 },
            { q: 'The light bulb ___ by Edison.', opts: ['invented', 'was invented', 'invents', 'is inventing'], ans: 1 }
          ],
          5: [
            { q: 'Tom is ___ honest than Jack.', opts: ['more', 'most', 'very', 'much'], ans: 0 },
            { q: 'I have known her ___ primary school.', opts: ['for', 'since', 'from', 'in'], ans: 1 },
            { q: 'If you work hard, you ___ succeed.', opts: ['will', 'would', 'did', 'do'], ans: 0 },
            { q: 'The forests ___ being destroyed.', opts: ['is', 'are', 'was', 'be'], ans: 1 },
            { q: '___ would you like for dinner?', opts: ['What', 'Who', 'Where', 'When'], ans: 0 }
          ],
          6: [
            { q: 'Asia is the ___ continent.', opts: ['large', 'larger', 'largest', 'most large'], ans: 2 },
            { q: 'I ___ writing to apply for the job.', opts: ['am', 'is', 'are', 'be'], ans: 0 },
            { q: 'She ___ many difficulties in her life.', opts: ['overcome', 'overcomes', 'overcame', 'overcoming'], ans: 2 },
            { q: 'The Pacific Ocean ___ the largest ocean.', opts: ['is', 'are', 'was', 'were'], ans: 0 },
            { q: 'You should ___ more vegetables.', opts: ['eat', 'eats', 'eating', 'ate'], ans: 0 }
          ]
        };
        var pool = grammarByStage[stage] || grammarByStage[1];
        var selected = [];
        for (var i = 0; i < count; i++) {
          var idx = Math.floor(Math.random() * pool.length);
          var g = pool[idx];
          selected.push({
            type: 'grammar',
            question: g.q,
            options: g.opts,
            answer: g.ans,
            hint: '语法知识点'
          });
        }
        return selected;
      },

      _genReadingQ: function(stage, count) {
        var passages = [
          {
            text: 'David is a student in Shanghai. He goes to school by metro every day. His favorite subject is English. He wants to be a teacher when he grows up. On weekends, he likes to read books and play basketball with his friends.',
            q: 'How does David go to school?',
            opts: ['By metro', 'By bus', 'By car', 'On foot'],
            ans: 0
          },
          {
            text: 'The giant panda is one of the most famous animals in the world. Pandas live in the mountains of China. They eat bamboo for about 12 hours every day. Baby pandas are very small when they are born - only about 100 grams! Pandas are endangered, but people are working hard to protect them.',
            q: 'What do pandas eat?',
            opts: ['Meat', 'Bamboo', 'Fish', 'Fruits'],
            ans: 1
          },
          {
            text: 'Water is very important for life. About 70% of the Earth\'s surface is covered by water. However, most of this water is salt water in the oceans. Only about 3% is fresh water, and much of that is frozen in glaciers. We must save water because it is a precious resource.',
            q: 'What percentage of Earth\'s surface is covered by water?',
            opts: ['About 30%', 'About 50%', 'About 70%', 'About 90%'],
            ans: 2
          },
          {
            text: 'The Spring Festival is the most important festival in China. Families get together and have a big dinner. Children receive red envelopes with money inside. People set off fireworks and wear new clothes. The festival usually lasts for 15 days.',
            q: 'What do children receive during Spring Festival?',
            opts: ['Toys', 'Books', 'Red envelopes', 'Candy'],
            ans: 2
          },
          {
            text: 'The internet has changed our lives in many ways. We can now shop online, talk to friends around the world, and find information about almost anything. However, we should also be careful about privacy and not spend too much time online.',
            q: 'According to the passage, what should we be careful about?',
            opts: ['Shopping', 'Talking', 'Privacy', 'Information'],
            ans: 2
          }
        ];
        var selected = [];
        for (var i = 0; i < count; i++) {
          var idx = Math.floor(Math.random() * passages.length);
          var p = passages[idx];
          selected.push({
            type: 'reading',
            passage: p.text,
            question: p.q,
            options: p.opts,
            answer: p.ans,
            hint: '仔细阅读短文，找出相关信息'
          });
        }
        return selected;
      },

      _genWritingQ: function(stage, count) {
        var topics = [
          { q: 'Write 5-8 sentences about your daily routine.', hint: 'Include: wake up time, school, after-school activities, evening routine' },
          { q: 'Write 5-8 sentences about your best friend.', hint: 'Include: name, appearance, personality, why you like him/her' },
          { q: 'Write 5-8 sentences about your favorite season.', hint: 'Include: weather, activities, clothes, why you like it' }
        ];
        var selected = [];
        for (var i = 0; i < count; i++) {
          var idx = Math.floor(Math.random() * topics.length);
          var t = topics[idx];
          selected.push({
            type: 'writing',
            question: t.q,
            answer: 'open',
            hint: t.hint,
            scoringGuide: '语法正确 (40%)，词汇丰富 (30%)，内容完整 (30%)'
          });
        }
        return selected;
      },

      _genSpeakingQ: function(stage, count) {
        var prompts = [
          { q: 'Read the following passage aloud with correct pronunciation.', content: 'Good morning! My name is Li Hua. I am a student in Shanghai. I like learning English because it is fun and useful.', hint: '注意单词发音和句子语调' },
          { q: 'Describe your school in 3-5 sentences.', content: 'My school is big and beautiful. There is a library, a playground, and many classrooms. I like my school very much.', hint: '用完整的句子描述，注意流利度' }
        ];
        var selected = [];
        for (var i = 0; i < count; i++) {
          var idx = Math.floor(Math.random() * prompts.length);
          var p = prompts[idx];
          selected.push({
            type: 'speaking',
            question: p.q,
            content: p.content,
            answer: 'open',
            hint: p.hint,
            useWebSpeech: true
          });
        }
        return selected;
      },

      // 检查阶段是否已解锁
      isStageUnlocked: function(stage) {
        if (stage <= 1) return true;
        // 检查前一阶段是否已通过
        var results = this.getExamResults();
        var prevResult = results[stage - 1];
        if (!prevResult || prevResult.length === 0) return false;
        // 取最新一次成绩
        var latest = prevResult[prevResult.length - 1];
        return latest.score >= this.PASSING_SCORE;
      },

      // 保存考试成绩
      saveExamResult: function(result) {
        var DB_NAME = 'EliteEnglishExamDB';
        return new Promise(function(resolve, reject) {
          if (typeof indexedDB === 'undefined') {
            try {
              var results = JSON.parse(localStorage.getItem('elite_english_exam_results') || '{}');
              if (!results[result.stage]) results[result.stage] = [];
              results[result.stage].push(result);
              localStorage.setItem('elite_english_exam_results', JSON.stringify(results));
              resolve(true);
            } catch(e) { reject(e); }
            return;
          }
          var request = indexedDB.open(DB_NAME, 1);
          request.onupgradeneeded = function(e) {
            var db = e.target.result;
            if (!db.objectStoreNames.contains('exams')) {
              var store = db.createObjectStore('exams', { keyPath: 'id', autoIncrement: true });
              store.createIndex('stage', 'stage', { unique: false });
            }
          };
          request.onsuccess = function(e) {
            var db = e.target.result;
            var tx = db.transaction('exams', 'readwrite');
            var store = tx.objectStore('exams');
            store.add(result);
            tx.oncomplete = function() { db.close(); resolve(true); };
            tx.onerror = function() { db.close(); reject(tx.error); };
          };
          request.onerror = function(e) { reject(e.target.error); };
        });
      },

      // 获取考试成绩
      getExamResults: function(stage) {
        // 同步回退到 localStorage
        try {
          var results = JSON.parse(localStorage.getItem('elite_english_exam_results') || '{}');
          if (stage) return results[stage] || [];
          return results;
        } catch(e) {
          return stage ? [] : {};
        }
      },

      // 获取阶段考试状态
      getStageExamStatus: function(stage) {
        var results = this.getExamResults(stage);
        var passed = false;
        var bestScore = 0;
        var attempts = (results || []).length;
        if (results && results.length > 0) {
          results.forEach(function(r) {
            if (r.score > bestScore) bestScore = r.score;
            if (r.score >= 80) passed = true;
          });
        }
        return {
          stage: stage,
          unlocked: this.isStageUnlocked(stage),
          attempts: attempts,
          bestScore: bestScore,
          passed: passed,
          passingScore: this.PASSING_SCORE
        };
      }
    };

    // Auto-check on init (delayed to not block page load)
    setTimeout(function() { if (R.checkLinks) R.checkLinks(); }, 10000);

    // 初始化时缓存资源数据到 IndexedDB
    setTimeout(function() {
      if (R.cacheResourceData) R.cacheResourceData();
    }, 3000);

    return R;
  }

  // =======================================================================
  // 初始化：localStorage 缓存 → JSON 文件 → 内嵌降级（三层兜底）
  // =======================================================================
  var CACHE_KEY = 'elite_english_resource_cache';
  var CACHE_VERSION_KEY = 'elite_english_resource_cache_ver';

  function getCachedData() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        var data = JSON.parse(raw);
        var ver = localStorage.getItem(CACHE_VERSION_KEY);
        console.log('[Resources] 使用 localStorage 缓存数据 (v' + (ver || '?') + ')');
        return data;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function setCachedData(data, version) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
      if (version) localStorage.setItem(CACHE_VERSION_KEY, version);
    } catch (e) {
      console.warn('[Resources] 缓存写入失败（可能配额不足）:', e.message);
    }
  }

  function fetchAndCache() {
    if (typeof fetch !== 'function') return;
    fetch('data/resources.json')
      .then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      })
      .then(function (jsonData) {
        setCachedData(jsonData, jsonData._version || '1');
        console.log('[Resources] 已从 resources.json 更新资源数据');
      })
      .catch(function (err) {
        console.warn('[Resources] 加载 resources.json 失败，使用缓存或降级数据:', err.message);
      });
  }

  function initResources() {
    // 1. 优先使用 localStorage 缓存（离线可用）
    var cached = getCachedData();
    if (cached) {
      // 异步尝试更新（不阻塞渲染）
      fetchAndCache();
      return buildResources(cached);
    }

    // 2. 无缓存时使用内嵌降级数据，同时异步加载 JSON
    var result = buildResources(FALLBACK_DATA);
    fetchAndCache();
    return result;
  }

  // =======================================================================
  // 离线题库预生成器 (P1#4)
  // 后台静默生成全部 84 个单元的词汇题并存入 IndexedDB
  // 支持增量更新，离线状态下直接读取本地题库
  // =======================================================================
  var OfflineQuestionBankPreloader = {
    DB_NAME: 'elite_english_qbank',
    DB_VERSION: 1,
    STORE_NAME: 'questionBank',

    /**
     * 初始化 IndexedDB
     * @returns {Promise}
     */
    initDB: function() {
      return _openQBankDB();
    },

    /**
     * 预生成所有单元的题目
     * @param {function} progressCallback - 进度回调 (current, total)
     * @returns {Promise}
     */
    preloadAll: function(progressCallback) {
      var self = this;
      var totalUnits = 84;
      var generated = 0;
      var unitIds = [];

      // 生成所有单元的 ID 列表
      var grades = ['4A', '4B', '5A', '5B', '6A', '6B'];
      var unitCounts = [6, 6, 12, 12, 12, 12]; // 4A:6, 4B:6, 5A:12, 5B:12, 6A:12, 6B:12
      var totalGen = 0;
      for (var gi = 0; gi < grades.length; gi++) {
        totalGen += unitCounts[gi];
      }
      totalUnits = totalGen;
      var unitIdx = 0;
      for (var gi2 = 0; gi2 < grades.length; gi2++) {
        for (var ui = 1; ui <= unitCounts[gi2]; ui++) {
          unitIds.push(grades[gi2] + '_U' + ui);
        }
      }

      return _openQBankDB().then(function(db) {
        // 先获取已存在的单元
        var tx = db.transaction(self.STORE_NAME, 'readonly');
        var store = tx.objectStore(self.STORE_NAME);
        var existingReq = store.getAllKeys();
        return new Promise(function(resolve) {
          existingReq.onsuccess = function() {
            var existingKeys = existingReq.result || [];
            db.close();
            resolve(existingKeys);
          };
          existingReq.onerror = function() { db.close(); resolve([]); };
        }).then(function(existingKeys) {
          // 过滤出需要新生成的单元
          var pendingUnits = unitIds.filter(function(uid) {
            return existingKeys.indexOf(uid) === -1;
          });
          return self._generateUnits(pendingUnits, progressCallback, totalUnits, existingKeys.length);
        });
      });
    },

    /**
     * 预生成指定单元的题目
     * @param {string} unitId
     * @returns {Promise}
     */
    preloadUnit: function(unitId) {
      var self = this;
      return _openQBankDB().then(function(db) {
        var tx = db.transaction(self.STORE_NAME, 'readonly');
        var store = tx.objectStore(self.STORE_NAME);
        var getReq = store.get(unitId);
        return new Promise(function(resolve) {
          getReq.onsuccess = function() {
            if (getReq.result) {
              db.close();
              resolve(getReq.result.questions);
              return;
            }
            db.close();
            // 生成题目
            self._generateSingleUnit(unitId).then(function(questions) {
              resolve(questions);
            });
          };
          getReq.onerror = function() { db.close(); resolve([]); };
        });
      });
    },

    /**
     * 从本地题库获取题目
     * @param {string} unitId
     * @param {string} type - 'vocabulary' | 'grammar' | 'all'
     * @returns {Promise<array>}
     */
    getLocalQuestions: function(unitId, type) {
      var self = this;
      return _openQBankDB().then(function(db) {
        var tx = db.transaction(self.STORE_NAME, 'readonly');
        var store = tx.objectStore(self.STORE_NAME);
        var getReq = store.get(unitId);
        return new Promise(function(resolve) {
          getReq.onsuccess = function() {
            db.close();
            if (getReq.result && getReq.result.questions) {
              var questions = getReq.result.questions;
              if (type && type !== 'all') {
                questions = questions.filter(function(q) { return q.type === type; });
              }
              resolve(questions);
            } else {
              resolve([]);
            }
          };
          getReq.onerror = function() { db.close(); resolve([]); };
        });
      });
    },

    /**
     * 检查本地题库状态
     * @returns {Promise<object>} { totalUnits, loadedUnits, totalQuestions, lastUpdated }
     */
    getStatus: function() {
      var self = this;
      return _openQBankDB().then(function(db) {
        var tx = db.transaction(self.STORE_NAME, 'readonly');
        var store = tx.objectStore(self.STORE_NAME);
        var allReq = store.getAll();
        return new Promise(function(resolve) {
          allReq.onsuccess = function() {
            db.close();
            var all = allReq.result || [];
            var totalQuestions = 0;
            var lastUpdated = 0;
            all.forEach(function(entry) {
              if (entry.questions) totalQuestions += entry.questions.length;
              if (entry.updatedAt && entry.updatedAt > lastUpdated) lastUpdated = entry.updatedAt;
            });
            resolve({
              totalUnits: 84,
              loadedUnits: all.length,
              totalQuestions: totalQuestions,
              lastUpdated: lastUpdated || null
            });
          };
          allReq.onerror = function() { db.close(); resolve({ totalUnits: 84, loadedUnits: 0, totalQuestions: 0, lastUpdated: null }); };
        });
      });
    },

    /**
     * 检查是否需要更新
     * @returns {Promise<boolean>}
     */
    needsUpdate: function() {
      var self = this;
      return this.getStatus().then(function(status) {
        return status.loadedUnits < 84;
      });
    },

    /**
     * 检查 IndexedDB 存储用量
     * @returns {Promise<object>} { usage, quota, percent, unit }
     */
    checkQuota: function() {
      return new Promise(function(resolve) {
        if (navigator.storage && navigator.storage.estimate) {
          navigator.storage.estimate().then(function(estimate) {
            var usage = estimate.usage || 0;
            var quota = estimate.quota || 0;
            var percent = quota > 0 ? Math.round(usage / quota * 100) : 0;
            resolve({
              usage: usage,
              quota: quota,
              percent: percent,
              usageMB: (usage / 1024 / 1024).toFixed(1),
              quotaMB: (quota / 1024 / 1024).toFixed(1)
            });
          }).catch(function() {
            resolve({ usage: 0, quota: 0, percent: 0, usageMB: '0', quotaMB: '0', error: true });
          });
        } else {
          resolve({ usage: 0, quota: 0, percent: 0, usageMB: '0', quotaMB: '0', unavailable: true });
        }
      });
    },

    /**
     * 清理最久未使用的单元缓存（当配额超过80%时）
     * @returns {Promise<object>} { cleaned, freedMB }
     */
    cleanupIfNeeded: function() {
      var self = this;
      return this.checkQuota().then(function(quota) {
        if (quota.percent < 80) {
          return { cleaned: 0, skipped: true, reason: '配额充足(' + quota.percent + '%)' };
        }
        return self._cleanOldest().then(function(count) {
          return { cleaned: count, quota: quota.percent };
        });
      });
    },

    _cleanOldest: function() {
      return new Promise(function(resolve) {
        var request = indexedDB.open('elite_english_qbank', 1);
        request.onsuccess = function(e) {
          var db = e.target.result;
          if (!db.objectStoreNames.contains('questionBank')) { db.close(); resolve(0); return; }
          var tx = db.transaction('questionBank', 'readwrite');
          var store = tx.objectStore('questionBank');
          var getAll = store.getAll();
          getAll.onsuccess = function() {
            var items = getAll.result || [];
            // 按最后访问时间排序，删除最旧的30%
            items.sort(function(a, b) { return (a.lastAccessed || 0) - (b.lastAccessed || 0); });
            var deleteCount = Math.ceil(items.length * 0.3);
            var deleted = 0;
            for (var i = 0; i < Math.min(deleteCount, items.length); i++) {
              store.delete(items[i].id);
              deleted++;
            }
            tx.oncomplete = function() { db.close(); resolve(deleted); };
          };
          getAll.onerror = function() { db.close(); resolve(0); };
        };
        request.onerror = function() { resolve(0); };
      });
    },

    /**
     * 公开方法：生成指定类型的题目（不存入 IndexedDB）
     * @param {string} unitId
     * @param {string} type - 'vocabulary' | 'grammar' | 'reading' | 'mixed'
     * @param {number} count
     * @returns {array}
     */
    generateQuestions: function(unitId, type, count) {
      if (!unitId) unitId = '4A_U1';
      if (!type) type = 'vocabulary';
      if (!count) count = 10;
      var stage = _getStageFromUnitId2(unitId);
      var questions = [];

      if (type === 'vocabulary') {
        questions = _generateVocabForUnit(unitId, stage, count);
      } else if (type === 'grammar') {
        questions = _generateGrammarForUnit(unitId, stage, count);
      } else if (type === 'reading') {
        questions = _generateReadingForUnit(unitId, stage, count);
      } else if (type === 'mixed') {
        var vocabCount = Math.ceil(count * 0.4);
        var grammarCount = Math.ceil(count * 0.3);
        var readingCount = count - vocabCount - grammarCount;
        questions = questions.concat(_generateVocabForUnit(unitId, stage, vocabCount));
        questions = questions.concat(_generateGrammarForUnit(unitId, stage, grammarCount));
        questions = questions.concat(_generateReadingForUnit(unitId, stage, readingCount));
      }

      return questions;
    },

    /**
     * 内部方法：批量生成题目并存入 IndexedDB
     */
    _generateUnits: function(unitIds, progressCallback, totalUnits, existingCount) {
      var self = this;
      var generated = existingCount;
      var chain = Promise.resolve();

      unitIds.forEach(function(unitId, index) {
        chain = chain.then(function() {
          return self._generateSingleUnit(unitId).then(function(questions) {
            return _saveQBankUnit(unitId, questions).then(function() {
              generated++;
              if (typeof progressCallback === 'function') {
                progressCallback(generated, totalUnits);
              }
            });
          });
        });
      });

      return chain;
    },

    /**
     * 内部方法：为单个单元生成题目
     */
    _generateSingleUnit: function(unitId) {
      var questions = [];
      var stage = _getStageFromUnitId2(unitId);

      // 词汇题 (5题)
      questions = questions.concat(_generateVocabForUnit(unitId, stage, 5));
      // 语法题 (3题)
      questions = questions.concat(_generateGrammarForUnit(unitId, stage, 3));
      // 阅读题 (2题)
      questions = questions.concat(_generateReadingForUnit(unitId, stage, 2));

      return Promise.resolve(questions);
    }
  };

  // 辅助函数：打开 IndexedDB
  function _openQBankDB() {
    return new Promise(function(resolve, reject) {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB not available'));
        return;
      }
      var request = indexedDB.open('elite_english_qbank', 1);
      request.onupgradeneeded = function(e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains('questionBank')) {
          db.createObjectStore('questionBank', { keyPath: 'id' });
        }
      };
      request.onsuccess = function(e) { resolve(e.target.result); };
      request.onerror = function(e) { reject(e.target.error); };
    });
  }

  // 辅助函数：保存题目到 IndexedDB
  function _saveQBankUnit(unitId, questions) {
    return _openQBankDB().then(function(db) {
      return new Promise(function(resolve, reject) {
        var tx = db.transaction('questionBank', 'readwrite');
        var store = tx.objectStore('questionBank');
        store.put({
          id: unitId,
          questions: questions,
          count: questions.length,
          updatedAt: Date.now(),
          lastAccessed: Date.now(),
          version: 1
        });
        tx.oncomplete = function() { db.close(); resolve(true); };
        tx.onerror = function(e) { db.close(); reject(e.target.error); };
      });
    });
  }

  // 辅助函数：根据 unitId 推断阶段
  function _getStageFromUnitId2(unitId) {
    var stageMap = {
      '4A_U1': 1, '4A_U2': 1, '4A_U3': 1, '4A_U4': 1, '4A_U5': 1, '4A_U6': 1,
      '4B_U1': 2, '4B_U2': 2, '4B_U3': 2, '4B_U4': 2, '4B_U5': 2, '4B_U6': 2,
      '5A_U1': 3, '5A_U2': 3, '5A_U3': 3, '5A_U4': 3, '5A_U5': 3, '5A_U6': 3,
      '5A_U7': 3, '5A_U8': 3, '5A_U9': 3, '5A_U10': 3, '5A_U11': 3, '5A_U12': 3,
      '5B_U1': 4, '5B_U2': 4, '5B_U3': 4, '5B_U4': 4, '5B_U5': 4, '5B_U6': 4,
      '5B_U7': 4, '5B_U8': 4, '5B_U9': 4, '5B_U10': 4, '5B_U11': 4, '5B_U12': 4,
      '6A_U1': 5, '6A_U2': 5, '6A_U3': 5, '6A_U4': 5, '6A_U5': 5, '6A_U6': 5,
      '6A_U7': 5, '6A_U8': 5, '6A_U9': 5, '6A_U10': 5, '6A_U11': 5, '6A_U12': 5,
      '6B_U1': 6, '6B_U2': 6, '6B_U3': 6, '6B_U4': 6, '6B_U5': 6, '6B_U6': 6,
      '6B_U7': 6, '6B_U8': 6, '6B_U9': 6, '6B_U10': 6, '6B_U11': 6, '6B_U12': 6
    };
    return stageMap[unitId] || 1;
  }

  // 辅助函数：生成词汇题
  function _generateVocabForUnit(unitId, stage, count) {
    var vocabPool = [
      { en: 'elephant', zh: '大象', pos: '名词' },
      { en: 'beautiful', zh: '美丽的', pos: '形容词' },
      { en: 'quickly', zh: '快速地', pos: '副词' },
      { en: 'library', zh: '图书馆', pos: '名词' },
      { en: 'science', zh: '科学', pos: '名词' },
      { en: 'adventure', zh: '冒险', pos: '名词' },
      { en: 'discover', zh: '发现', pos: '动词' },
      { en: 'important', zh: '重要的', pos: '形容词' },
      { en: 'weather', zh: '天气', pos: '名词' },
      { en: 'dangerous', zh: '危险的', pos: '形容词' },
      { en: 'exercise', zh: '锻炼', pos: '名词/动词' },
      { en: 'explore', zh: '探索', pos: '动词' },
      { en: 'environment', zh: '环境', pos: '名词' },
      { en: 'technology', zh: '技术', pos: '名词' },
      { en: 'tradition', zh: '传统', pos: '名词' },
      { en: 'delicious', zh: '美味的', pos: '形容词' },
      { en: 'remember', zh: '记住', pos: '动词' },
      { en: 'volunteer', zh: '志愿者', pos: '名词' },
      { en: 'gradually', zh: '逐渐地', pos: '副词' },
      { en: 'wonderful', zh: '精彩的', pos: '形容词' }
    ];
    var questions = [];
    var pool = vocabPool.slice(0);
    for (var i = 0; i < count && pool.length > 0; i++) {
      var idx = Math.floor(Math.random() * pool.length);
      var word = pool.splice(idx, 1)[0];
      var distractors = [];
      var distPool = vocabPool.filter(function(w) { return w.en !== word.en; });
      for (var j = 0; j < 3 && distPool.length > 0; j++) {
        var di = Math.floor(Math.random() * distPool.length);
        distractors.push(distPool.splice(di, 1)[0].zh);
      }
      while (distractors.length < 3) distractors.push('以上都不是');
      var options = [word.zh].concat(distractors);
      // 随机排列选项
      var correctIdx = 0;
      for (var k = options.length - 1; k > 0; k--) {
        var randIdx = Math.floor(Math.random() * (k + 1));
        var tmp = options[k];
        options[k] = options[randIdx];
        options[randIdx] = tmp;
        if (randIdx === correctIdx) correctIdx = k;
        else if (k === correctIdx) correctIdx = randIdx;
      }
      questions.push({
        type: 'vocabulary',
        question: '"' + word.en + '" 的中文意思是？',
        options: options,
        answer: correctIdx,
        hint: word.pos || '',
        unitId: unitId
      });
    }
    return questions;
  }

  // 辅助函数：生成语法题
  function _generateGrammarForUnit(unitId, stage, count) {
    var grammarPool = [
      { q: 'She ___ to school every day.', opts: ['go', 'goes', 'going', 'went'], ans: 1, hint: '一般现在时三单' },
      { q: 'There ___ a book on the desk.', opts: ['is', 'are', 'am', 'be'], ans: 0, hint: 'There be 句型' },
      { q: 'I ___ my homework yesterday.', opts: ['do', 'does', 'did', 'doing'], ans: 2, hint: '一般过去时' },
      { q: 'They are ___ football now.', opts: ['play', 'plays', 'played', 'playing'], ans: 3, hint: '现在进行时' },
      { q: 'This is ___ interesting book.', opts: ['a', 'an', 'the', '/'], ans: 1, hint: '冠词' },
      { q: '___ you like some tea?', opts: ['Do', 'Would', 'Are', 'Is'], ans: 1, hint: '情态动词' },
      { q: 'She can ___ English well.', opts: ['speaks', 'spoke', 'speak', 'speaking'], ans: 2, hint: '情态动词后接原形' },
      { q: 'My brother is ___ than me.', opts: ['tall', 'taller', 'tallest', 'more tall'], ans: 1, hint: '比较级' },
      { q: 'I ___ to Beijing last summer.', opts: ['go', 'went', 'goes', 'going'], ans: 1, hint: '一般过去时' },
      { q: '___ is your favorite color?', opts: ['What', 'Who', 'Where', 'When'], ans: 0, hint: '疑问词' }
    ];
    var selected = [];
    for (var i = 0; i < count; i++) {
      var idx = Math.floor(Math.random() * grammarPool.length);
      var g = grammarPool[idx];
      selected.push({
        type: 'grammar',
        question: g.q,
        options: g.opts,
        answer: g.ans,
        hint: g.hint,
        unitId: unitId
      });
    }
    return selected;
  }

  // 辅助函数：生成阅读题
  function _generateReadingForUnit(unitId, stage, count) {
    var passages = [
      { text: 'Tom is a student. He gets up at 7:00 every morning. He goes to school by bus. He likes English and math. After school, he plays football with his friends.', q: 'How does Tom go to school?', opts: ['By bus', 'On foot', 'By bike', 'By car'], ans: 0 },
      { text: 'Lucy has a pet dog. Its name is Bobby. Bobby is white and brown. It likes to play with a ball. Lucy walks Bobby every evening.', q: 'What color is Bobby?', opts: ['Black', 'White and brown', 'Gray', 'Yellow'], ans: 1 },
      { text: 'The sun is a star. It gives us light and heat. Plants need sunlight to grow. Without the sun, there would be no life on Earth.', q: 'What do plants need to grow?', opts: ['Water only', 'Sunlight', 'Wind', 'Rocks'], ans: 1 },
      { text: 'Shanghai is a big city in China. It has many tall buildings. The Huangpu River runs through the city. Many people visit Shanghai every year.', q: 'What river runs through Shanghai?', opts: ['Yangtze River', 'Yellow River', 'Huangpu River', 'Pearl River'], ans: 2 }
    ];
    var selected = [];
    for (var i = 0; i < count; i++) {
      var idx = Math.floor(Math.random() * passages.length);
      var p = passages[idx];
      selected.push({
        type: 'reading',
        passage: p.text,
        question: p.q,
        options: p.opts,
        answer: p.ans,
        hint: '仔细阅读短文，找出相关信息',
        unitId: unitId
      });
    }
    return selected;
  }

  // =======================================================================
  // 资源链接健康度仪表盘 (P1#6)
  // 统计资源链接健康状态，提供仪表盘数据接口
  // =======================================================================
  var LinkHealthDashboard = {
    /**
     * 获取链接健康度概览
     * @returns {object} { total, healthy, dead, fallbackActive, noFallback, lastCheck, score }
     */
    getOverview: function() {
      var CHECK_KEY = 'elite_english_link_check';
      var BROKEN_KEY = 'elite_english_broken_links';
      var lastCheck = {};
      try { lastCheck = JSON.parse(localStorage.getItem(CHECK_KEY) || '{}'); } catch(e) {}
      var broken = {};
      try { broken = JSON.parse(localStorage.getItem(BROKEN_KEY) || '{}'); } catch(e) {}

      var total = lastCheck.total || 0;
      var dead = lastCheck.dead || 0;
      var healthy = (lastCheck.live || 0);
      var unknown = lastCheck.unknown || 0;

      // 统计 fallback 激活情况
      var fallbackActive = 0;
      var noFallback = 0;
      if (typeof EnglishResources !== 'undefined') {
        var cats = EnglishResources.getAllCategories();
        cats.forEach(function(cat) {
          cat.items.forEach(function(item) {
            if (item.links) {
              item.links.forEach(function(link) {
                if (broken[link.url]) {
                  if (link.fallback) fallbackActive++;
                  else noFallback++;
                }
              });
            }
          });
        });
      }

      var score = this.calculateScore(healthy, dead, total);

      return {
        total: total,
        healthy: healthy,
        dead: dead,
        unknown: unknown,
        fallbackActive: fallbackActive,
        noFallback: noFallback,
        lastCheck: lastCheck.timestamp || null,
        score: score
      };
    },

    /**
     * 获取死链详情列表
     * @returns {array}
     */
    getDeadLinks: function() {
      var BROKEN_KEY = 'elite_english_broken_links';
      var broken = {};
      try { broken = JSON.parse(localStorage.getItem(BROKEN_KEY) || '{}'); } catch(e) {}
      var result = [];
      Object.keys(broken).forEach(function(url) {
        result.push({
          url: url,
          label: broken[url].label || '',
          firstSeen: broken[url].firstSeen,
          lastSeen: broken[url].lastSeen,
          daysDead: Math.floor((Date.now() - broken[url].firstSeen) / (1000 * 60 * 60 * 24))
        });
      });
      return result;
    },

    /**
     * 获取各分类的健康度
     * @returns {object} { categoryName: { total, healthy, dead, score } }
     */
    getCategoryHealth: function() {
      var BROKEN_KEY = 'elite_english_broken_links';
      var broken = {};
      try { broken = JSON.parse(localStorage.getItem(BROKEN_KEY) || '{}'); } catch(e) {}

      var result = {};
      if (typeof EnglishResources === 'undefined') return result;

      var cats = EnglishResources.getAllCategories();
      cats.forEach(function(cat) {
        var total = 0;
        var dead = 0;
        cat.items.forEach(function(item) {
          if (item.links) {
            item.links.forEach(function(link) {
              if (link.url) {
                total++;
                if (broken[link.url]) dead++;
              }
            });
          }
        });
        if (total > 0) {
          result[cat.name] = {
            total: total,
            healthy: total - dead,
            dead: dead,
            score: total > 0 ? Math.round((total - dead) / total * 100) : 100
          };
        }
      });
      return result;
    },

    /**
     * 计算健康度分数 (0-100)
     * @returns {number}
     */
    calculateScore: function(healthy, dead, total) {
      if (total === 0) return 100;
      var raw = Math.round((healthy / total) * 100);
      return Math.max(0, Math.min(100, raw));
    },

    /**
     * 运行全量链接检测
     * @returns {Promise}
     */
    runFullCheck: function() {
      if (typeof EnglishResources !== 'undefined' && typeof EnglishResources.checkLinks === 'function') {
        EnglishResources.checkLinks(true);
        return Promise.resolve({ success: true, message: '链接检测已启动，结果将在检测完成后更新' });
      }
      return Promise.resolve({ success: false, message: '资源系统未加载' });
    }
  };

  // =======================================================================
  // 导出到全局
  // =======================================================================
  var EnglishResources = initResources();
  global.EnglishResources = EnglishResources;
  global.OfflineQuestionBankPreloader = OfflineQuestionBankPreloader;
  global.LinkHealthDashboard = LinkHealthDashboard;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = EnglishResources;
  }

})(typeof window !== 'undefined' ? window : this);