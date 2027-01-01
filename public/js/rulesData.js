'use strict';

// 全部 9 款游戏的「简略版」与「正式详规版」规则数据（严格对齐服务端引擎逻辑与官方规则书）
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
    subtitle: 'For Sale · 2–6 人 · 竞拍与暗拍',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>开局领现金（<strong>2–4人 $18k / 5–6人 $14k</strong>）：上半场公开竞拍低价囤好房，下半场同时暗拍卖房换支票，最后<strong>剩余现金 + 支票总额</strong>最高者赢。</p>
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
          <li><strong>人数适配与起始现金</strong>：<strong>3 人局</strong>各移 6 张（8 轮，<strong>$18k</strong>）；<strong>4 人局</strong>各移 2 张（7 轮，<strong>$18k</strong>）；<strong>5 人局</strong>全用（6 轮，<strong>$14k</strong>）；<strong>6 人局</strong>全用（5 轮，<strong>$14k</strong>）；2 人适配各移 10 张（10 轮，$18k）。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>二、第一阶段：公开竞拍买房</h4>
        <ol>
          <li>每轮翻开等于玩家人数的房产卡，按数值<strong>从小到大</strong>排列。首轮随机先手，此后由<strong>上一轮拍得最大房产的玩家</strong>先手。</li>
          <li>轮到你时二选一：
            <ul>
              <li><strong>加价</strong>：给出严格高于当前全场最高叫价的整数（不可超过自身剩余现金）。</li>
              <li><strong>放弃</strong>：立即拿走场上<strong>剩余最小数字</strong>的房产，并仅支付你本轮个人最高叫价的<strong>一半（向下取整）</strong>（例：叫 $5k 放弃实付 $2k；未叫过价放弃则 $0k 免费获得）。</li>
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
        <p>共 16 张牌、8 种角色。每回合抽 1 打 1 淘汰对手；小局存活到最后或牌堆空时点数最大者赢 1 枚蜡封（<strong>2人先赢 7 枚 / 3人 5 枚 / 4人 4 枚</strong>夺冠）。</p>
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
          <li><strong>获胜目标</strong>：2 人局率先赢得 <strong>7 枚</strong>蜡封；3 人局 <strong>5 枚</strong>；4 人局 <strong>4 枚</strong>。</li>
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
    subtitle: 'Skull · 2–6 人 · 极简心理战',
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
              <li><strong>翻出任意骷髅</strong>：挑战立即失败！若翻到<strong>自己的骷髅</strong>，挑战者可<strong>自选</strong>永久丢弃 1 张自己的圆盘并继续先手；若踩中<strong>对手的骷髅</strong>，则从挑战者全部圆盘中<strong>随机永久失去 1 张</strong>，且<strong>下轮改由该骷髅主人先手</strong>！圆盘归零即被淘汰。</li>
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
    subtitle: '6 Nimmt! · 2–10 人 · 暗出互坑派对',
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
    subtitle: 'Modern Art · 2–5 人 · 5 种拍卖炒画',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>每人开局 <strong>$100k</strong>（<strong>屏风保密，仅本人可见</strong>），打 <strong>4 季</strong>。轮流当卖家上拍画作，<strong>哪位画家本季摆得多就能涨价变现</strong>，4 季后总现金最多者胜。</p>
      </div>
      <div class="rule-block">
        <h4>核心机制速记</h4>
        <ul>
          <li><strong>5 种拍卖</strong>：公开竞价 / 轮流一次 / 暗标竞拍 / 一口价 / 双重拍卖（可顺时针接盘抢当卖家，无人搭售则原卖家免费白拿）。</li>
          <li><strong>资金流向</strong>：别人拍走钱给卖家；<strong>卖家自己拍下则付给银行</strong>。</li>
          <li><strong>结季与估值</strong>：任意画家本季摆出<strong>第 5 张画</strong>不拍卖并立即结季！前三名分别 <strong>+$30k / +$20k / +$10k</strong>（累加前季身价），未进前三本季废纸 <strong>$0k</strong>。</li>
        </ul>
      </div>
    `,
    detailed: `
      <div class="rule-block">
        <h4>一、画作分布、资金保密与发牌（70 张 · 4 季）</h4>
        <ul>
          <li><strong>5 位画家顺序（从左到右，并列时靠左优先，因此靠左画作更少以平衡）</strong>：炽金 Lite (12张)、青鸟 Yoko (13张)、绯影 Cristin (14张)、翠格 Gitter (15张)、幽蓝 Krypto (16张)，共 70 张。</li>
          <li><strong>资金保密</strong>：每人初始现金 <strong>$100k</strong>，藏于画廊屏风后，<strong>对局中仅本人可见</strong>，第 4 季结算终局时全员公开比拼总资产。</li>
          <li><strong>各季发牌数</strong>：5 人局第 1–4 季分别发 <strong>8 / 3 / 3 / 0</strong> 张；4 人局 <strong>9 / 4 / 4 / 0</strong> 张；3 人局 <strong>10 / 6 / 6 / 0</strong> 张；2 人局 <strong>12 / 6 / 6 / 0</strong> 张。上季未打完的手牌保留至下季，第 4 季不补发新牌。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>二、5 种拍卖方式完整规则</h4>
        <table class="rules-table">
          <thead><tr><th>方式</th><th>规则详解</th></tr></thead>
          <tbody>
            <tr><td>公开竞价</td><td>从卖家下家起顺时针自由加价或暂不跟价；有人加价后其余人可重新跟价，直至其余全员放弃；若所有对手均未出价，卖家免费（$0k）收下</td></tr>
            <tr><td>轮流一次</td><td>从卖家下家起顺时针每人仅有 <strong>1 次</strong>加价或放弃机会，<strong>卖家最后拍板</strong>（可加价自购付银行，或放弃让最高价者买走；无人出价则卖家免费收下）</td></tr>
            <tr><td>暗标竞拍</td><td>所有玩家（含卖家）同时秘密出价（可出 $0k），亮价后最高者得；若平手，<strong>卖家本人最优先，其次离卖家顺时针更近者</strong>胜出</td></tr>
            <tr><td>一口价</td><td>卖家设定定价（不可超过自身现金），顺时针依次表态买下或放弃；第一位买下者付款给卖家，若全员放弃则<strong>卖家须按定价付给银行自购</strong></td></tr>
            <tr><td>双重拍卖</td><td>原出牌者可从手牌追加 1 张<strong>同画家的非双重画作</strong>打包一起拍（按第 2 张的拍卖方式执行）。若原出牌者不搭售或无匹配牌，则<strong>顺时针征询其他玩家</strong>：首位搭出同画家非双重画作者<strong>抢任本轮卖家并收取全部货款</strong>；若绕桌一周无人搭售，则<strong>原出牌者免费（$0k）直接收下该画</strong>！</td></tr>
          </tbody>
        </table>
      </div>
      <div class="rule-block">
        <h4>三、第 5 张结季与累加身价</h4>
        <ul>
          <li>每摆出 1 张画，该画家本季计数 +1；<strong>一旦某画家本季计数达到 5</strong>（包括双重拍卖搭出的第 5 张），<strong>触发结季的那 1 张（或双重拍卖的 2 张）均不予拍卖、无人购得</strong>，但计入该画家本季排名张数，本季<strong>立即结算</strong>（若所有玩家手牌打光也会结季）。</li>
          <li>按本季摆出张数排名前 3 的画家分别获得 <strong>+$30k / +$20k / +$10k</strong> 并永久累加至累计身价（张数并列时，画家栏靠左者排前）。</li>
          <li>本季<strong>进入前 3</strong> 的画家，各玩家手里已购的该画家画作每张按<strong>「当前累计总身价」</strong>向银行兑现；<strong>未进前 3</strong> 的画家本季每张价值 <strong>$0k</strong>（即使前几季曾涨过价）。结季后清空已购画作，下季由<strong>打出第 5 张画的玩家的下家</strong>先手；4 季打完总现金最多者夺冠。</li>
        </ul>
      </div>
    `,
  },

  abraca: {
    name: '出包魔法师',
    subtitle: 'Abraca…What? · 2–5 人 · 额头盲猜施法',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>共 36 块法术石，<strong>编号 = 全副总张数</strong>。<strong>你看不见自己的 5 块，只能看对手的！</strong>靠推理喊法术施法互炸，先拿 <strong>8 分</strong>夺冠。</p>
      </div>
      <div class="rule-block">
        <h4>核心规则</h4>
        <ul>
          <li><strong>喊中自己有的法术</strong>：释放效果，并可继续连锁喊编号 <strong>≥ 上次</strong> 的法术，或见好就收补满 5 石。</li>
          <li><strong>喊了自己没有的（出包！）</strong>：通常<strong>自爆扣 1 血</strong>；若喊错 <strong>1 号古代巨龙</strong>，须<strong>掷骰自扣 1–3 血</strong>！回合立刻结束。</li>
          <li>清空 5 石或击倒对手得 <strong>+3 分</strong>（其余存活者 +1 分），<strong>存活者</strong>可兑现猫头鹰秘密石每块 <strong>+1 分</strong>；阵亡者本局 0 分。</li>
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
        <h4>三、连锁限制、巨龙反噬与计分</h4>
        <ul>
          <li>每回合<strong>至少须尝试施法 1 次</strong>。成功后可随时点击「结束回合」补满 5 石，也可继续连锁施法——但下一次喊出的法术编号<strong>必须大于或等于刚成功施放的编号</strong>。</li>
          <li><strong>出包与巨龙反噬</strong>：喊出自己没有的 2–8 号法术扣 <strong>1 血</strong>；若喊错 <strong>1 号古代巨龙</strong>，触发巨龙反噬须<strong>掷骰自扣 1–3 血</strong>！出包后回合立即结束（未阵亡则补满 5 石）。</li>
          <li><strong>小局结算</strong>：有玩家清光 5 石 → 该玩家 <strong>+3 分</strong>；有玩家被对手击倒 → 击倒者 <strong>+3 分</strong>、其他存活者各 <strong>+1 分</strong>；若玩家自己出包自爆阵亡 → 无击杀奖，其余存活者各 <strong>+1 分</strong>。<strong>仅存活玩家（血量 &gt; 0）</strong>可额外兑现各自收藏的秘密石（+1 分/块）；阵亡者本局得 0 分。任一玩家达到 <strong>8 分</strong> 夺冠！</li>
        </ul>
      </div>
    `,
  },

  survive: {
    name: '逃离绝命岛',
    subtitle: 'Survive: Escape from Atlantis · 2–4 人 · 远洋沉岛求生',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>先轮流选分值（1–6 分）把 <strong>10 名探险者</strong>部署到岛上与放 2 艘船；<strong>落地后连自己也不能再偷看分值！</strong>靠记忆护送高分探险者跨过 5 格远洋登上<strong>四角安全岛</strong>，同时沉岛放怪互坑；<strong>火山一喷发立刻终局</strong>！</p>
      </div>
      <div class="rule-block">
        <h4>每回合固定 3 步</h4>
        <ol>
          <li><strong>移动 3 步</strong>（可选打 1 张秘宝）：走陆地 / 登船 / 划船（空船也可划）/ 游泳（限 1 格/回合且不可回岛）；登上四角安全岛永久获救。</li>
          <li><strong>沉没 1 块海岛</strong>：严格按 <strong>沙滩 → 森林 → 山脉</strong> 顺序沉没，翻出救生船、海怪、大漩涡、秘宝（含自动防鲨/防鲸盾）或<strong>火山终局</strong>。</li>
          <li><strong>海怪骰出击</strong>：<strong>鲨鱼(2格)吃泳者 · 鲸鱼(3格)撞翻船 · 海蛇(1格)毁船吞人全灭</strong>！</li>
        </ol>
      </div>
    `,
    detailed: `
      <div class="rule-block">
        <h4>一、13×13 远洋棋盘与开局轮流布放</h4>
        <ul>
          <li><strong>163 格大海域 + 40 块海岛</strong>：<strong>16 沙滩</strong>、<strong>16 森林</strong>、<strong>8 山脉</strong>（随机铺于中央，山脉含 1 块<strong>火山爆发</strong>）。岛屿外缘至四角安全岛均为 <strong>5 格远洋航程</strong>，紧邻安全岛的珊瑚格为登岸水域；中央海湾与四角航道初始巡游 <strong>5 条海蛇</strong>。</li>
          <li><strong>轮流布放与暗分规则</strong>：每人 10 名探险者（<code>6×1, 5×1, 4×1, 3×2, 2×2, 1×3</code>，总 28 分）。开局顺时针轮流挑选分值放到空岛屿上（每格限 1 人），再轮流在紧邻陆地的近海放每人 2 艘空船。<strong>探险者一旦落子，包括本人在内全员均不可再偷看分值，直至终局统一揭晓！</strong></li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>二、回合 3 阶段完整规则</h4>
        <ol>
          <li><strong>移动阶段（共 3 点移动力 + 可选 1 张行动秘宝）</strong>：
            <ul>
              <li><strong>陆地与单向入海</strong>：陆地相邻移动、下海游泳或直接登上相邻空位船均耗 1 步。<strong>一旦离开陆地，永不可再爬回下沉中的岛屿！</strong></li>
              <li><strong>船只控制权与载量</strong>：每船最多载 <strong>3 人</strong>。<strong>空船任何玩家均可划动</strong>；载人船由<strong>船上人数最多（或并列最多）</strong>的玩家控制，每航行 1 格海域耗 1 步。支持相邻船只间耗 1 步换船。</li>
              <li><strong>游泳限制与登安全岛</strong>：水中游泳者每回合最多移动 <strong>1 格</strong>（打出海豚护送可提至 3 格），且只能在<strong>同一海域格</strong>登船。船只不能直接开上安全岛，须靠岸至珊瑚登岸格后，每名探险者各耗 1 步登上安全岛获救。</li>
            </ul>
          </li>
          <li><strong>沉岛阶段（沙滩 → 森林 → 山脉）</strong>：
            <ul>
              <li>必须沉光全部<strong>沙滩</strong>后才可沉<strong>森林</strong>，沉光森林后才可沉<strong>山脉</strong>；岛上探险者全部落水。</li>
              <li><strong>即时事件</strong>：<strong>火山爆发</strong>（立即终局）、<strong>大漩涡</strong>（清空该格与相邻海域格内全部船、人、海怪）、<strong>发现救生船</strong>（生成船且格内最多 3 名落水者自动登船）、<strong>鲨鱼/鲸鱼现身</strong>（生成并立刻攻击）。</li>
              <li><strong>秘宝板块（暗藏手牌）</strong>：行动类（海豚护送、顺风扬帆、驱离鲨鱼/鲸鱼）于自己移动阶段打出；防御类（<strong>屠鲨防具、防鲸护盾</strong>）遇袭时<strong>自动触发</strong>救人并反杀该海怪！</li>
            </ul>
          </li>
          <li><strong>海怪骰阶段</strong>：自动掷出 6 面海怪骰（鲨鱼/鲸鱼/海蛇各 1/3），移动 1 只对应海怪（遇猎物攻击即止步）——<strong>鲨鱼（最多 2 格）</strong>吃游泳者不伤船；<strong>鲸鱼（最多 3 格）</strong>撞翻船不吃人；<strong>海蛇（最多 1 格）</strong>毁船吞人全灭。</li>
        </ol>
      </div>
      <div class="rule-block">
        <h4>三、终局触发与计分</h4>
        <p>翻出<strong>火山爆发</strong>或场上全部探险者均获救/遇难时立刻结束（未登安全岛者全部 0 分），揭晓全部已获救探险者底部分值，<strong>总分最高者夺冠</strong>（平分比获救人数更多者胜）。</p>
      </div>
    `,
  },

  cubosaurs: {
    name: '方块恐龙',
    subtitle: 'Cubosaurs · 2–5 人 · 传牌接龙与 DNA 进化',
    brief: `
      <div class="rule-block">
        <h4>一句话玩法</h4>
        <p>3–5 人打 <strong>2 轮</strong>（2 人打 <strong>3 轮</strong>）。每回合面对传来的恐龙手牌，二选一：<strong>全部收入自己的恐龙园</strong>，或者<strong>从自己园里贴 1 张不同种类的恐龙卡把整手牌传给下家</strong>！牌堆抽空结算，累计总分最高者胜。</p>
      </div>
      <div class="rule-block">
        <h4>核心得分规律</h4>
        <ul>
          <li><strong>每种恐龙性格不同</strong>：霸王龙 <code>1张+4 / 4+张-5</code>（独居称王）；剑龙 <code>1张+2 / 4+张+8</code>；雷龙 <code>2–3张+2/+5，4+张-5</code>；五角龙 <code>3–4+张+3/+7</code>；翼龙永远合计 <code>-1分</code> 但自带丰富 DNA。</li>
          <li><strong>灰/黑迅猛龙</strong>：两两异色配对得双方正分，落单则扣对应分。</li>
          <li><strong>恐龙蛋</strong>：对应恐龙全场最多（含并列）得 <code>+2～+4</code>，否则 <code>-3</code>。</li>
          <li><strong>DNA 进化</strong>：收到带 DNA 图标的卡即得 1 枚 DNA，每回合可买 1 张进化能力；终局未花完的 DNA 每 <strong>2 枚 +1 分</strong>。</li>
        </ul>
      </div>
    `,
    detailed: `
      <div class="rule-block">
        <h4>一、55 张牌库与轮次设置</h4>
        <ul>
          <li><strong>牌库组成</strong>：7 种恐龙各 7 张（霸王龙、剑龙、雷龙、翼龙、五角龙、灰迅猛龙、黑迅猛龙，共 49 张）+ 6 张唯一恐龙蛋 = <strong>55 张</strong>。</li>
          <li><strong>每轮发牌</strong>：从 55 张中随机抽取 <strong>10 × 玩家人数</strong> 张作为本轮牌库（其余移出本轮）。每人先明置发 <strong>4 张</strong>作为起始恐龙园（其中含 DNA 图标的卡立刻发放 DNA 指示物）。</li>
          <li><strong>轮次与方向</strong>：3–5 人局打 <strong>2 轮</strong>，2 人局打 <strong>3 轮</strong>。第 1/3 轮顺时针传牌，<strong>第 2 轮逆时针传牌</strong>，并由上一轮得分最低者先手。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>二、回合流程（收牌 OR 贴牌传走）</h4>
        <ol>
          <li><strong>取得待决手牌</strong>：若上家拒绝并传给你一手牌，则直接处理这手牌；否则从牌堆顶翻 1 张（若此时牌堆已空，<strong>本轮立即结束并计分</strong>）。</li>
          <li><strong>可选购买 1 张 DNA 进化板块</strong>：每回合最多购买 1 张桌面上公开的进化能力（消耗对应数量 DNA，立即生效或留至轮末计分）。</li>
          <li><strong>二选一决策（作用于整手牌）</strong>：
            <ul>
              <li><strong>A. 全部收入</strong>：将待决手牌全部加入自己恐龙园，每张带 DNA 图标的卡获 1 枚 DNA（公共池空时从对手处拿取）。</li>
              <li><strong>B. 拒绝并传给下家</strong>：须从自己恐龙园里选 <strong>1 张当前待决手牌中尚未出现的种类</strong>贴入手牌，再把整手牌传给下家（所有恐龙蛋合算同一类；灰/黑迅猛龙算 2 种不同类型）。若无合法卡可贴，则必须选择全部收入。</li>
            </ul>
          </li>
        </ol>
      </div>
      <div class="rule-block">
        <h4>三、完整物种计分表</h4>
        <table class="rules-table">
          <thead><tr><th>恐龙物种</th><th>1 张</th><th>2 张</th><th>3 张</th><th>4+ 张</th></tr></thead>
          <tbody>
            <tr><td>霸王龙（橙）</td><td>+4</td><td>+1</td><td>-2</td><td>-5</td></tr>
            <tr><td>剑龙（蓝）</td><td>+2</td><td>-1</td><td>-2</td><td>+8</td></tr>
            <tr><td>雷龙（紫）</td><td>-3</td><td>+2</td><td>+5</td><td>-5</td></tr>
            <tr><td>翼龙（粉）</td><td>-1</td><td>-1</td><td>-1</td><td>-1</td></tr>
            <tr><td>五角龙（绿）</td><td>-3</td><td>-1</td><td>+3</td><td>+7</td></tr>
          </tbody>
        </table>
        <ul>
          <li><strong>灰 / 黑迅猛龙</strong>：每张卡面印有分值（1 / 2 / 3）。轮末自动按最有利方式将灰、黑迅猛龙两两配对，配对成功的卡各得其正分，落单的卡各扣其对应分。</li>
          <li><strong>6 张恐龙蛋</strong>：霸王龙蛋(+3/-3)、剑龙蛋(+4/-3)、雷龙蛋(+2/-3)、翼龙蛋(+3/-3)、五角龙蛋(+3/-3)、迅猛龙蛋(+4/-3，合并统计灰+黑总数)。你持有该物种数量为全场最多（含并列）即得正分，否则扣 3 分。</li>
        </ul>
      </div>
      <div class="rule-block">
        <h4>四、DNA 进化与终局平手</h4>
        <ul>
          <li>每轮桌面公开 <code>人数 + 1</code> 张 DNA 进化板块（未售出的留至下轮，其余洗匀补齐）；玩家未花费的 DNA 指示物跨轮保留。</li>
          <li>全部轮次结束后，<strong>总分 = 各轮恐龙得分之和 + ⌊剩余 DNA ÷ 2⌋</strong>。总分最高者夺冠；若平分，则最后一轮得分更高者胜。</li>
        </ul>
      </div>
    `,
  },
};
