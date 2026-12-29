'use strict';

// 30 张标准房产卡（价值 1–30，各 1 张）
const PROPERTY_CARDS = [
  { id: 'pr01', value: 1,  name: '纸箱蜗居', tier: 1 },
  { id: 'pr02', value: 2,  name: '漏水窝棚', tier: 1 },
  { id: 'pr03', value: 3,  name: '旧车篷屋', tier: 1 },
  { id: 'pr04', value: 4,  name: '废弃亭子', tier: 1 },
  { id: 'pr05', value: 5,  name: '林间树屋', tier: 1 },
  { id: 'pr06', value: 6,  name: '老旧房车', tier: 2 },
  { id: 'pr07', value: 7,  name: '集装箱房', tier: 2 },
  { id: 'pr08', value: 8,  name: '红砖小屋', tier: 2 },
  { id: 'pr09', value: 9,  name: '溪边木屋', tier: 2 },
  { id: 'pr10', value: 10, name: '乡间谷仓', tier: 2 },
  { id: 'pr11', value: 11, name: '街角平房', tier: 3 },
  { id: 'pr12', value: 12, name: '湖畔小屋', tier: 3 },
  { id: 'pr13', value: 13, name: '灯塔宿舍', tier: 3 },
  { id: 'pr14', value: 14, name: '山坡民宅', tier: 3 },
  { id: 'pr15', value: 15, name: '庭院小楼', tier: 3 },
  { id: 'pr16', value: 16, name: '老洋房',   tier: 4 },
  { id: 'pr17', value: 17, name: '河景联排', tier: 4 },
  { id: 'pr18', value: 18, name: '双拼别墅', tier: 4 },
  { id: 'pr19', value: 19, name: '花园洋楼', tier: 4 },
  { id: 'pr20', value: 20, name: '海滨公寓', tier: 4 },
  { id: 'pr21', value: 21, name: '森林木邸', tier: 5 },
  { id: 'pr22', value: 22, name: '悬崖海墅', tier: 5 },
  { id: 'pr23', value: 23, name: '葡萄庄园', tier: 5 },
  { id: 'pr24', value: 24, name: '古典宅邸', tier: 5 },
  { id: 'pr25', value: 25, name: '市中心豪宅', tier: 5 },
  { id: 'pr26', value: 26, name: '云端跃层', tier: 6 },
  { id: 'pr27', value: 27, name: '翡翠古堡', tier: 6 },
  { id: 'pr28', value: 28, name: '皇室行宫', tier: 6 },
  { id: 'pr29', value: 29, name: '摩天私邸', tier: 6 },
  { id: 'pr30', value: 30, name: '星际太空站', tier: 6 },
];

// 30 张标准支票卡（$0, $2k–$15k 各 2 张；跳过 $1k）
const CHECK_DENOMINATIONS = [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
const CHECK_CARDS = [];
for (const val of CHECK_DENOMINATIONS) {
  CHECK_CARDS.push({ id: `ck_${val}_a`, value: val });
  CHECK_CARDS.push({ id: `ck_${val}_b`, value: val });
}

module.exports = {
  PROPERTY_CARDS,
  CHECK_CARDS,
  CHECK_DENOMINATIONS,
};
