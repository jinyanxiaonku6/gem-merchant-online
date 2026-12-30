'use strict';

// 全部 8 款游戏的「简略版」与「正式详规版」规则数据（严格对齐服务端引擎逻辑）
export const RULES_DATA = {
  'gem-merchant': {
    name: '宝石商人',
    subtitle: 'Splendor · 2–4 人 · 轻策略引擎',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>拿宝石筹码 → 买发展卡换<strong>永久折扣</strong> → 滚雪球买高分卡、迎贵族 → 率先冲到 <strong>15 分</strong>触发终局。</p>
      </div>
      <div class="rule-block">
        <h4>每回合 4 选 1</h4>
        <ol>
          <li><strong>拿 3 异色</strong>常规宝石（堆不足 3 种时有多少拿多少）。</li>
          <li><strong>拿 2 同色</strong>常规宝石（前提：该色剩余 <strong>≥ 4 枚</strong>）。</li>
          <li><strong>保留 1 张卡</strong>（上限 3 张）并拿 <strong>1 枚黄金</strong>（黄金百搭，且只能靠保留获取）。</li>
          <li><strong>购买 1 张卡</strong>（场上或已保留），已有方牌提供永久减价。</li>
        </ol>
      </div>
      <div class="rule-block">
        <h4>记住两个要点</h4>
        <ul>
          <li><strong>贵族（+3 分）</strong>：回合末只算<strong>方牌永久折扣</strong>，不算圆形筹码，达标自动来访。</li>
          <li><strong>筹码上限 10 枚</strong>：含黄金，超额须当场退回；平分时<strong>买卡更少</strong>者胜。</li>
        </ul>
      </div>
    `,
    detailed: `
      <div class="rule-block">
        <h4>一、配件与开局设置</h4>
        <ul>
          <li><strong>宝石筹码</strong>：白（钻石）、蓝（蓝宝石）、绿（翡翠）、红（红宝石）、黑（黑玛瑙）5 种常规色。<strong>2 人局各 4 枚，3 人局各 5 枚，4 人局各 7 枚</strong>；万能<strong>黄金固定 5 枚</strong>。</li>
          <li><strong>发展卡（共 90 张）</strong>：I 级 40 张（低价攒折扣）、II 级 30 张（过渡与 1–3 分）、III 级 20 张（高价 3–5 分），五色成本完全对称。每级翻开 4 张展示。</li>
          <li><strong>贵族板块（共 10 张）</strong>：随机翻出 <strong>玩家人数 + 1</strong> 张，每张固定 3 分。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>二、回合行动规范（4 选 1）</h4>
        <ol>
          <li><strong>拿取 3 枚不同颜色常规宝石</strong>：不能拿黄金。若公共堆剩余有货的常规色仅剩 1 或 2 种，则允许拿 1 或 2 枚不同色。</li>
          <li><strong>拿取 2 枚相同颜色常规宝石</strong>：执行前该颜色在公共堆中必须<strong>至少剩余 4 枚</strong>。</li>
          <li><strong>保留 1 张发展卡 + 拿 1 枚黄金</strong>：可选场上公开卡（对手可查看）或从任意牌堆顶盲抽（仅本人可见）。每人最多同时保留 <strong>3 张</strong>。若黄金堆已空，仍可保留卡牌但不获黄金。</li>
          <li><strong>购买 1 张发展卡</strong>：可买场上公开卡或自己保留卡。每种颜色先扣除对应<strong>已买发展卡提供的永久折扣</strong>，剩余净价用常规筹码支付，不足部分由黄金 1:1 补足。买完场上卡立即从同级牌堆补翻 1 张。</li>
        </ol>
      </div>
      <div class="rule-block">
        <h4>三、回合末结算与特殊边界</h4>
        <ul>
          <li><strong>10 枚筹码上限检查</strong>：主行动完成后，若持有筹码总数（含黄金）超过 10 枚，必须自由选择并退回多余筹码至恰好 10 枚（可退回刚拿到的筹码或黄金）。</li>
          <li><strong>贵族自动来访</strong>：仅核对<strong>已购发展卡右上角的永久宝石图标</strong>（手中筹码与黄金均不计入）。若同时满足 2 位及以上贵族条件，本回合<strong>仅可选 1 位</strong>来访（不消耗行动）。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>四、终局与平手裁定</h4>
        <p>当任一玩家总分（发展卡分 + 贵族分）达到或超过 <strong>15 分</strong> 时，触发最后一轮；必须继续进行至本轮最后一位玩家行动结束（确保全员回合数一致）后再行结算。<strong>总分最高者获胜</strong>；若总分相同，则<strong>累计购买发展卡张数更少</strong>者胜（张数亦相同则并列夺冠）。</p>
      </div>
    `,
  },

  'for-sale': {
    name: '房地产大亨',
    subtitle: 'For Sale · 2–4 人 · 竞拍与暗拍',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>每人开局 <strong>$18k</strong>：上半场公开竞拍低价囤好房，下半场同时暗拍卖房换支票，最后<strong>剩余现金 + 支票总额</strong>最高者赢。</p>
      </div>
      <div class="rule-block">
        <h4>两阶段要点</h4>
        <ul>
          <li><strong>第一阶段（买房）</strong>：轮流加价或放弃拿最小房。<strong>放弃只需付你本轮叫价的一半（向下取整）</strong>；没出价直接放弃则免费！最后留下的人全额买最大房。</li>
          <li><strong>第二阶段（卖房）</strong>：全员同时暗选 1 套房，亮牌后<strong>数字越大拿越贵的支票</strong>（支票面额 $0k、$2k–$15k，无 $1k）。</li>
        </ul>
      </div>
    `,
    detailed: `
      <div class="rule-block">
        <h4>一、配件与开局设置</h4>
        <ul>
          <li><strong>房产卡（30 张）</strong>：编号 <strong>1–30</strong> 各 1 张（数值越大越优质）。</li>
          <li><strong>支票卡（30 张）</strong>：<strong>$0k</strong> 以及 <strong>$2k–$15k</strong> 各 2 张（共 15 档，<strong>跳过 $1k</strong>）。</li>
          <li><strong>人数适配</strong>：<strong>4 人局</strong>随机移除 2 张房产与 2 张支票（共 7 轮）；<strong>3 人局</strong>各移除 6 张（共 8 轮）；<strong>2 人局</strong>各移除 10 张（共 10 轮）。</li>
          <li><strong>起始现金</strong>：每位玩家均持有 <strong>$18k</strong> 现金。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>二、第一阶段：公开竞拍买房</h4>
        <ol>
          <li>每轮翻开等于玩家人数的房产卡，按数值<strong>从小到大</strong>排列。首轮随机先手，此后由<strong>上一轮拍得最大房产的玩家</strong>先手。</li>
          <li>轮到你时二选一：
            <ul>
              <li><strong>加价</strong>：给出严格高于当前全场最高叫价的整数（不可超过自身剩余现金）。</li>
              <li><strong>放弃</strong>：立即拿走场上<strong>剩余最小数字</strong>的房产，并仅支付你本轮个人最高叫价的<strong>一半（向下取整）</strong>（例：叫 $5k 放弃实付 $2k；未叫过价放弃则 $0k 免费捡漏）。</li>
            </ul>
          </li>
          <li>当场上仅剩最后 1 名未放弃玩家时，其自动拿走剩余最大房产并<strong>全额支付</strong>自身叫价。全部房产拍完进入第二阶段。</li>
        </ol>
      </div>
      <div class="rule-block">
        <h4>三、第二阶段：同时暗拍卖房</h4>
        <ol>
          <li>每轮翻开等于玩家人数的支票卡，从小到大排开。</li>
          <li>所有玩家同时从自己手牌中<strong>秘密选择 1 套房产</strong>盖放。</li>
          <li>全员提交后同步亮牌：按所出房产数值从高到低，依次拿走金额从高到低的对应支票（因 1–30 号唯一，绝无平手）。</li>
        </ol>
      </div>
      <div class="rule-block">
        <h4>四、终局计分与平手裁定</h4>
        <p>所有房产售罄后结算：<strong>总资产 = 第一阶段剩余现金 + 第二阶段全部支票金额</strong>。总资产最高者夺冠；若平分，则<strong>剩余现金更多</strong>者胜。</p>
      </div>
    `,
  },

  'love-letter': {
    name: '情书',
    subtitle: 'Love Letter · 2–4 人 · 微推理快局',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>共 16 张牌、8 种角色。每回合抽 1 打 1 淘汰对手；小局存活到最后或牌堆空时点数最大者赢 1 枚蜡封（<strong>2人先赢 4 枚 / 3–4人先赢 3 枚</strong>夺冠）。</p>
      </div>
      <div class="rule-block">
        <h4>三条核心铁律</h4>
        <ul>
          <li>顶部常驻 <strong>1–8 记牌器</strong>，点任意角色芯片可查效果。</li>
          <li>手握<strong>王子(5)或国王(6) + 伯爵夫人(7)</strong> 时，<strong>必须打出伯爵夫人</strong>。</li>
          <li>打出或被迫弃掉<strong>公主(8)</strong>，立即出局！</li>
        </ul>
      </div>
    `,
    detailed: `
      <div class="rule-block">
        <h4>一、牌库与开局设置</h4>
        <ul>
          <li>全副共 <strong>16 张角色牌</strong>。每小局洗匀后先<strong>暗移除 1 张</strong>（2 人局额外<strong>明置移除 3 张</strong>放于桌面供推理），再发给每位玩家 1 张起始手牌。</li>
          <li><strong>获胜目标</strong>：2 人局率先赢得 <strong>4 枚</strong>蜡封；3–4 人局率先赢得 <strong>3 枚</strong>蜡封。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>二、8 种角色完整效果表</h4>
        <table class="rules-table">
          <thead><tr><th>点</th><th>角色</th><th>张</th><th>完整技能效果</th></tr></thead>
          <tbody>
            <tr><td>1</td><td>侍卫</td><td>5</td><td>指定 1 名未免疫对手，猜其手牌为 2–8 中某张（不能猜侍卫），猜中则对方立即出局</td></tr>
            <tr><td>2</td><td>神父</td><td>2</td><td>指定 1 名未免疫对手，私密查看其当前手牌（仅你可见）</td></tr>
            <tr><td>3</td><td>男爵</td><td>2</td><td>指定 1 名未免疫对手，两人私下对比剩余手牌点数，点数小者出局（平手无事）</td></tr>
            <tr><td>4</td><td>侍女</td><td>2</td><td>直到你下个回合开始前，免疫其他玩家一切角色效果</td></tr>
            <tr><td>5</td><td>王子</td><td>2</td><td>指定 1 名玩家（<strong>可指定自己</strong>），令其弃掉手牌并重抽 1 张；若牌堆已空则改抽开局暗移除牌；若弃掉公主则直接出局</td></tr>
            <tr><td>6</td><td>国王</td><td>1</td><td>指定 1 名未免疫对手，与对方交换剩余手牌</td></tr>
            <tr><td>7</td><td>伯爵夫人</td><td>1</td><td>无主动效果；但当你同时持有<strong>王子(5)或国王(6)</strong>时，<strong>必须打出伯爵夫人</strong></td></tr>
            <tr><td>8</td><td>公主</td><td>1</td><td>全场最高点数；但一旦因任何原因打出或被弃掉，<strong>你立即出局</strong></td></tr>
          </tbody>
        </table>
      </div>
      <div class="rule-block">
        <h4>三、免疫边界与小局平手规则</h4>
        <ul>
          <li><strong>全员受侍女保护时</strong>：打出 1/2/3/6 号牌允许无目标空放；但打出 <strong>5 王子</strong>时若其他存活者均受保护，则<strong>必须对自己使用</strong>。</li>
          <li><strong>牌堆抽空结算</strong>：所有存活者亮牌，手牌点数最大者赢 1 枚蜡封；若点数相同，则比较本小局各自<strong>已弃牌点数总和更大</strong>者胜（仍同则并列各得 1 枚）。</li>
        </ul>
      </div>
    `,
  },

  skull: {
    name: '骷髅牌',
    subtitle: 'Skull · 2–4 人 · 极简心理战',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>每人 <strong>3 朵玫瑰 + 1 个骷髅</strong>。轮流盖盘或喊「我敢翻出 X 朵玫瑰」，<strong>率先成功挑战 2 次</strong>（或成为最后幸存者）夺冠！</p>
      </div>
      <div class="rule-block">
        <h4>三步流程</h4>
        <ol>
          <li>全员先暗盖 1 张圆盘上桌。</li>
          <li>轮流选择：<strong>再暗盖 1 张</strong>，或<strong>叫价挑战</strong>（一旦有人叫价就只能加价或放弃）。</li>
          <li>挑战者<strong>必须先翻光自己叠顶</strong>，再自由翻别人的；翻够玫瑰赢 1 分，翻到骷髅就炸并永久丢 1 盘！</li>
        </ol>
      </div>
    `,
    detailed: `
      <div class="rule-block">
        <h4>一、配件与胜负条件</h4>
        <ul>
          <li>每位玩家初始拥有 <strong>4 张圆盘</strong>：<strong>3 张玫瑰（安全） + 1 张骷髅（陷阱）</strong>。</li>
          <li><strong>获胜方式（满足任一即可）</strong>：率先累计赢得 <strong>2 次翻牌挑战</strong>；或淘汰其他所有对手成为场上唯一存活玩家。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>二、每轮 4 个阶段</h4>
        <ol>
          <li><strong>开局首垫</strong>：所有存活玩家同时暗选 1 张圆盘正面朝下放到自己面前。</li>
          <li><strong>加垫或发起挑战</strong>：从先手起轮流行动，若你手头还有未放的圆盘，可选择在自己叠顶<strong>暗加 1 张</strong>，或<strong>发起挑战叫价</strong>（1 至场上圆盘总数）；若手里已无盘可加，则必须叫价。</li>
          <li><strong>竞价阶段</strong>：一旦有人叫价，不再允许放盘。顺时针轮流选择<strong>加高叫价</strong>（严格高于当前最高且不超过场上圆盘总数）或<strong>放弃本轮竞价</strong>。若有人直接喊到场上圆盘总数，或其余玩家全部放弃，最高叫价者成为挑战者。</li>
          <li><strong>翻牌结算</strong>：
            <ul>
              <li>挑战者<strong>必须先从自己叠顶一张张翻完自己全部圆盘</strong>，此后方可自由挑选任意对手叠顶未翻开的圆盘。</li>
              <li><strong>翻满目标数量玫瑰</strong>：挑战成功，得 <strong>1 分</strong>，下轮由该挑战者先手。</li>
              <li><strong>翻出任意骷髅</strong>：挑战立即失败！若翻到<strong>自己的骷髅</strong>，挑战者可<strong>自选</strong>永久丢弃 1 张自己的圆盘；若踩中<strong>对手的骷髅</strong>，则从挑战者全部圆盘中<strong>随机永久失去 1 张</strong>。圆盘归零即被淘汰。</li>
            </ul>
          </li>
        </ol>
      </div>
    `,
  },

  azul: {
    name: '花砖物语',
    subtitle: 'Azul · 2–4 人 · 抽象策略拼图',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>从工坊或中央拿<strong>同色全部瓷砖</strong>填进 5 行图案线，轮末满行自动贴墙连线得分；任意玩家完成 <strong>1 条完整横行</strong>后终局加分决胜。</p>
      </div>
      <div class="rule-block">
        <h4>新手速记</h4>
        <ul>
          <li>点中某色瓷砖后，右侧会<strong>自动高亮可放行并预告「满!+X分 / 溢Y」</strong>。</li>
          <li>拿走工坊某色后，该工坊其余异色滑进中央；每轮第一个从中央拿砖得<strong>先手标记（-1 分，下轮先手）</strong>。</li>
          <li><strong>终局大奖</strong>：整行 <strong>+2</strong> · 整列 <strong>+7</strong> · 集齐 5 块同色 <strong>+10</strong>。</li>
        </ul>
      </div>
    `,
    detailed: `
      <div class="rule-block">
        <h4>一、配件与开局设置</h4>
        <ul>
          <li><strong>100 块釉面瓷砖</strong>：钴蓝、暖黄、朱红、墨黑、青绿 5 色各 20 块，装入布袋随机抽取。</li>
          <li><strong>工坊盘数量</strong>：2 人局 <strong>5 盘</strong>、3 人局 <strong>7 盘</strong>、4 人局 <strong>9 盘</strong>；每轮开局每盘放 4 块瓷砖，中央池放置 1 枚「先手标记」。</li>
          <li><strong>个人棋盘</strong>：左侧 5 行图案线（容量分别为 1/2/3/4/5）、右侧固定配色 5×5 花砖墙、底部 7 格地板扣分区（依次扣 <code>-1, -1, -2, -2, -2, -3, -3</code>）。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>二、拿砖与放置限制</h4>
        <ol>
          <li>选 1 个工坊拿走<strong>该盘中某一种颜色的全部瓷砖</strong>，盘内其余异色瓷砖滑入中央池；<strong>或者</strong>从中央池拿走某一种颜色的全部瓷砖（若先手标记仍在中央，须同时拿走放进地板区，下轮变为先手）。</li>
          <li>所拿瓷砖必须全部放入同一条图案行（或全部直接丢入地板）：
            <ul>
              <li>图案行只能放<strong>同色</strong>瓷砖，且不能已满。</li>
              <li>若你右侧 5×5 墙面<strong>同行已经贴过该颜色</strong>，则不能再向该图案行放入此色。</li>
              <li>超出该行容量的多余瓷砖<strong>溢出掉进地板扣分区</strong>（地板满 7 格后再多出的直接弃入回收盖，不再扣分）。</li>
            </ul>
          </li>
        </ol>
      </div>
      <div class="rule-block">
        <h4>三、轮末贴墙与连线计分公式</h4>
        <ul>
          <li>当所有工坊和中央池拿空后，逐行结算：<strong>放满的行</strong>取 1 块贴到墙面对应色格（其余弃入回收盖）；<strong>未满的行保留至下一轮</strong>。</li>
          <li><strong>单块贴墙得分</strong>：若四周上下左右均无相邻已贴砖，得 <strong>+1 分</strong>；若横向有相邻，算整条连续横向长度；若纵向有相邻，算整条连续纵向长度；<strong>横纵均有则两者相加</strong>（例：横连 2 块 + 竖连 2 块 = <strong>+4 分</strong>）。</li>
          <li>随后扣除地板区全部罚分（总分最低扣至 <strong>0 分</strong>，不为负）。若布袋抽空，自动将回收盖内瓷砖洗回布袋。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>四、终局触发与奖励加分</h4>
        <p>当任一玩家墙面拼出至少 <strong>1 条完整横行（5 块）</strong>时，本轮贴墙结束后进入终局奖励：每条完整横行 <strong>+2 分</strong>、每条完整竖列 <strong>+7 分</strong>、每种集齐 5 块同色瓷砖 <strong>+10 分</strong>。总分最高者夺冠（同分比完整横行数多者胜）。</p>
      </div>
    `,
  },

  take6: {
    name: '谁是牛头王',
    subtitle: '6 Nimmt! · 2–4 人 · 暗出互坑派对',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>104 张数字牌，每人发 10 张打 10 回合。每回合全员暗出 1 张，从小到大自动往 4 排末尾接，<strong>接到第 6 张的人吃整排牛头！累计牛头最少夺冠。</strong></p>
      </div>
      <div class="rule-block">
        <h4>三条关键规则</h4>
        <ul>
          <li>自动接到「末尾小于它、且<strong>差值最小</strong>」的那一排。</li>
          <li>比 4 排末尾都小时，由你<strong>自选 1 排吃掉</strong>（界面标「推荐」牛头最少排）。</li>
          <li><strong>牛头数</strong>：普通 1 牛 · 5 的倍数 2 牛 · 10 的倍数 3 牛 · 11 的倍数 5 牛 · <strong>55 号 = 7 牛</strong>。</li>
        </ul>
      </div>
    `,
    detailed: `
      <div class="rule-block">
        <h4>一、牌库与牛头扣分标准（104 张）</h4>
        <table class="rules-table">
          <thead><tr><th>号段特征</th><th>牛头数</th><th>示例</th></tr></thead>
          <tbody>
            <tr><td>55 号（传奇牌）</td><td>7 牛</td><td>55</td></tr>
            <tr><td>其余 11 的倍数</td><td>5 牛</td><td>11, 22, 33, 44, 66, 77, 88, 99</td></tr>
            <tr><td>其余 10 的倍数</td><td>3 牛</td><td>10, 20, 30, 40, 50, 60, 70, 80, 90, 100</td></tr>
            <tr><td>其余 5 的倍数</td><td>2 牛</td><td>5, 15, 25, 35, 45, 65, 75, 85, 95</td></tr>
            <tr><td>其余所有数字</td><td>1 牛</td><td>1, 2, 3, 4, 6, …</td></tr>
          </tbody>
        </table>
      </div>
      <div class="rule-block">
        <h4>二、发牌与回合流程（共 10 回合）</h4>
        <ol>
          <li>洗匀 104 张牌，桌上翻开 4 张作为 4 排起点，每人发 10 张手牌。</li>
          <li>每回合所有玩家<strong>同时暗选 1 张牌</strong>，全员选定后一齐亮牌，按数字<strong>从小到大</strong>依次落位。</li>
          <li><strong>接排规则</strong>：必须放到「末尾数字小于此牌，且差值最小」的那一排右侧。</li>
          <li><strong>爆 6 吃排</strong>：若放上去恰好成为该排<strong>第 6 张</strong>，该玩家吃掉该排前 5 张并累计全部牛头，自己打出的牌成为该排新的第 1 张。</li>
          <li><strong>最小牌自选吃排</strong>：若打出的牌比场上 4 排所有末尾数字都小，该玩家任选 1 排吃掉其全部牛头，并以自己的牌重新起排。</li>
        </ol>
      </div>
      <div class="rule-block">
        <h4>三、终局胜负</h4>
        <p>10 张手牌全部打完后结算，<strong>累计吃掉牛头数最少者获胜</strong>；若牛头数相同，则累计吃进牌张数更少者胜（仍同则并列）。</p>
      </div>
    `,
  },

  'modern-art': {
    name: '现代艺术',
    subtitle: 'Modern Art · 2–4 人 · 5 种拍卖炒画',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>每人开局 <strong>$100k</strong>，打 <strong>4 季</strong>。轮流当卖家上拍画作，<strong>哪位画家本季卖得多就能涨价变现</strong>，4 季后现金最多者胜。</p>
      </div>
      <div class="rule-block">
        <h4>核心机制速记</h4>
        <ul>
          <li><strong>5 种拍卖</strong>：公开竞价 / 轮流一次 / 暗标竞拍 / 一口价 / 双重拍卖（同画家打包）。</li>
          <li><strong>资金流向</strong>：别人拍走钱给卖家；<strong>卖家自己拍下则付给银行</strong>。</li>
          <li><strong>结季与估值</strong>：任意画家本季摆出<strong>第 5 张画</strong>立即结季！前三名分别 <strong>+$30k / +$20k / +$10k</strong>（累加前季身价），未进前三本季废纸 <strong>$0k</strong>。</li>
        </ul>
      </div>
    `,
    detailed: `
      <div class="rule-block">
        <h4>一、画作分布与开局（70 张 · 4 季）</h4>
        <ul>
          <li><strong>5 位画家（按并列优先级从左到右）</strong>：青鸟 Yoko (12张)、幽蓝 Krypto (13张)、绯影 Cristin (14张)、翠格 Gitter (15张)、炽金 Lite (16张)。</li>
          <li><strong>发牌数量</strong>：每人初始现金 <strong>$100k</strong>。4 人局第 1–4 季分别发 9/4/4/0 张；3 人局 10/6/6/0 张；2 人局 12/6/6/0 张（未打完的手牌保留至下季）。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>二、5 种拍卖方式完整规则</h4>
        <table class="rules-table">
          <thead><tr><th>方式</th><th>规则详解</th></tr></thead>
          <tbody>
            <tr><td>公开竞价</td><td>从卖家下家起轮流加价或暂不跟价；有人加价后其余人可重新跟价，直至其余全员放弃，最高价者得</td></tr>
            <tr><td>轮流一次</td><td>从卖家下家起顺时针每人仅有 <strong>1 次</strong>加价或放弃机会，<strong>卖家最后表态</strong>（可加 $1k 截胡自购或放弃让最高价者买走）</td></tr>
            <tr><td>暗标竞拍</td><td>所有玩家（含卖家）同时秘密写价（可填 $0k），亮价后最高者得；若平手，<strong>离卖家顺时针更近者（卖家本人最优先）</strong>胜出</td></tr>
            <tr><td>一口价</td><td>卖家设定价格（不可超过自身现金），顺时针依次表态买下或放弃；第一位同意者买走，若无人买则<strong>卖家须按定价付给银行自购</strong></td></tr>
            <tr><td>双重拍卖</td><td>卖家可从手牌追加 1 张<strong>同画家的非双重画作</strong>打包一起拍，并按第 2 张的拍卖方式执行；若不搭售或无同画家牌则单张按公开竞价</td></tr>
          </tbody>
        </table>
      </div>
      <div class="rule-block">
        <h4>三、季末结算与累加身价</h4>
        <ul>
          <li>每摆出 1 张画，该画家本季计数 +1；<strong>一旦某画家本季计数达到 5</strong>，该第 5 张画不再拍卖，本季<strong>立即结束并结算</strong>（若所有玩家手牌打光也会结季）。</li>
          <li>按本季卖出张数排名前 3 的画家分别获得 <strong>+$30k / +$20k / +$10k</strong> 并永久累加到其累计身价上（张数并列时，画家栏靠左者排前）。</li>
          <li>本季<strong>进入前 3</strong> 的画家，所有玩家手里该画家已购画作每张按<strong>「当前累计总身价」</strong>兑现现金；<strong>未进前 3</strong> 的画家本季每张价值 <strong>$0k</strong>（即使前几季曾涨过价！）。结算后清空本季已购画作，4 季打完现金最多者夺冠。</li>
        </ul>
      </div>
    `,
  },

  abraca: {
    name: '出包魔法师',
    subtitle: 'Abraca…What? · 2–4 人 · 额头盲猜施法',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>共 36 块法术石，<strong>编号 = 全副总张数</strong>。<strong>你看不见自己的 5 块，只能看对手的！</strong>靠推理喊法术施法互炸，先拿 <strong>8 分</strong>夺冠。</p>
      </div>
      <div class="rule-block">
        <h4>核心规则</h4>
        <ul>
          <li><strong>喊中自己有的法术</strong>：释放效果，并可继续连锁喊编号 <strong>≥ 上次</strong> 的法术，或见好就收补满 5 石。</li>
          <li><strong>喊了自己没有的（出包！）</strong>：<strong>自爆扣 1 血</strong>，回合立刻结束！</li>
          <li>清空 5 石或击倒对手得 <strong>+3 分</strong>（幸存者 +1 分），猫头鹰收藏的秘密石每块 <strong>+1 分</strong>。</li>
        </ul>
      </div>
    `,
    detailed: `
      <div class="rule-block">
        <h4>一、配件与视野隔离</h4>
        <ul>
          <li><strong>36 块魔法石</strong>：编号 1–8，<strong>几号法术全副就有几张</strong>（1+2+3+4+5+6+7+8 = 36）。</li>
          <li><strong>开局设置</strong>：每小局每人满血 <strong>6 滴血</strong>、面前立 <strong>5 块魔法石</strong>（所有对手清晰可见，自己完全盲视），另暗扣 <strong>4 块秘密魔法石</strong>于牌桌中央。</li>
          <li>系统自动帮你统计每个法术的 <code>已出 X/Y</code> 与扣除对手可见石头后的 <code>可能 Z</code>（即藏在你手里、牌堆或秘密石中的数量）。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>二、8 种法术完整效果表</h4>
        <table class="rules-table">
          <thead><tr><th>号</th><th>法术名</th><th>总张</th><th>施放成功效果</th></tr></thead>
          <tbody>
            <tr><td>1</td><td>古代巨龙</td><td>1</td><td>掷骰（1–3），其他所有对手各扣对应点数血量</td></tr>
            <tr><td>2</td><td>黑暗幽灵</td><td>2</td><td>其他所有对手各扣 1 血，你自己回 1 血（上限 6）</td></tr>
            <tr><td>3</td><td>甜蜜梦境</td><td>3</td><td>掷骰（1–3），自己回复对应点数血量（上限 6）</td></tr>
            <tr><td>4</td><td>猫头鹰</td><td>4</td><td>偷看并收藏 1 块秘密魔法石，本小局结算时每块额外 +1 分</td></tr>
            <tr><td>5</td><td>闪电暴风</td><td>5</td><td>左右两侧相邻对手各扣 1 血（2 人局打唯一对手 1 血）</td></tr>
            <tr><td>6</td><td>暴风雪</td><td>6</td><td>左手边对手扣 1 血</td></tr>
            <tr><td>7</td><td>火球术</td><td>7</td><td>右手边对手扣 1 血</td></tr>
            <tr><td>8</td><td>魔法药水</td><td>8</td><td>自己回复 1 血（上限 6）</td></tr>
          </tbody>
        </table>
      </div>
      <div class="rule-block">
        <h4>三、连锁限制、出包与得分</h4>
        <ul>
          <li>每回合<strong>至少须尝试施法 1 次</strong>。成功后可随时点击「结束回合」补满 5 石，也可继续连锁施法——但下一次喊出的法术编号<strong>必须大于或等于刚成功施放的编号</strong>。</li>
          <li>一旦喊出自己手里没有的法术即<strong>出包自爆 -1 血</strong>，立即终止回合（若未阵亡则补满 5 石轮到下家）。</li>
          <li><strong>小局结算</strong>：有玩家清光 5 石 → 该玩家 <strong>+3 分</strong>；有玩家血量归 0 → 造成致命一击者（若自爆阵亡则算下家）<strong>+3 分</strong>，其他存活者各 <strong>+1 分</strong>；随后所有人再各自加上本局收藏的秘密石数量。任一玩家达到 <strong>8 分</strong> 立即夺冠！</li>
        </ul>
      </div>
    `,
  },
};
