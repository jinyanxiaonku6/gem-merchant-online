'use strict';

const GEM_COLORS = ['white', 'blue', 'green', 'red', 'black'];
const ALL_TOKEN_COLORS = [...GEM_COLORS, 'gold'];

const GEM_META = {
  white: { id: 'white', name: '钻石', short: '白', en: 'Diamond' },
  blue:  { id: 'blue',  name: '蓝宝石', short: '蓝', en: 'Sapphire' },
  green: { id: 'green', name: '翡翠', short: '绿', en: 'Emerald' },
  red:   { id: 'red',   name: '红宝石', short: '红', en: 'Ruby' },
  black: { id: 'black', name: '黑玛瑙', short: '黑', en: 'Onyx' },
  gold:  { id: 'gold',  name: '黄金', short: '金', en: 'Gold' },
};

const DEVELOPMENT_CARDS = [
  {
    "id": "c01",
    "level": 1,
    "bonus": "black",
    "points": 0,
    "cost": {
      "white": 1,
      "blue": 1,
      "green": 1,
      "red": 1,
      "black": 0
    }
  },
  {
    "id": "c02",
    "level": 1,
    "bonus": "black",
    "points": 0,
    "cost": {
      "white": 1,
      "blue": 2,
      "green": 1,
      "red": 1,
      "black": 0
    }
  },
  {
    "id": "c03",
    "level": 1,
    "bonus": "black",
    "points": 0,
    "cost": {
      "white": 2,
      "blue": 2,
      "green": 0,
      "red": 1,
      "black": 0
    }
  },
  {
    "id": "c04",
    "level": 1,
    "bonus": "black",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 1,
      "red": 3,
      "black": 1
    }
  },
  {
    "id": "c05",
    "level": 1,
    "bonus": "black",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 2,
      "red": 1,
      "black": 0
    }
  },
  {
    "id": "c06",
    "level": 1,
    "bonus": "black",
    "points": 0,
    "cost": {
      "white": 2,
      "blue": 0,
      "green": 2,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c07",
    "level": 1,
    "bonus": "black",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 3,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c08",
    "level": 1,
    "bonus": "black",
    "points": 1,
    "cost": {
      "white": 0,
      "blue": 4,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c09",
    "level": 1,
    "bonus": "blue",
    "points": 0,
    "cost": {
      "white": 1,
      "blue": 0,
      "green": 1,
      "red": 1,
      "black": 1
    }
  },
  {
    "id": "c10",
    "level": 1,
    "bonus": "blue",
    "points": 0,
    "cost": {
      "white": 1,
      "blue": 0,
      "green": 1,
      "red": 2,
      "black": 1
    }
  },
  {
    "id": "c11",
    "level": 1,
    "bonus": "blue",
    "points": 0,
    "cost": {
      "white": 1,
      "blue": 0,
      "green": 2,
      "red": 2,
      "black": 0
    }
  },
  {
    "id": "c12",
    "level": 1,
    "bonus": "blue",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 1,
      "green": 3,
      "red": 1,
      "black": 0
    }
  },
  {
    "id": "c13",
    "level": 1,
    "bonus": "blue",
    "points": 0,
    "cost": {
      "white": 1,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 2
    }
  },
  {
    "id": "c14",
    "level": 1,
    "bonus": "blue",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 2,
      "red": 0,
      "black": 2
    }
  },
  {
    "id": "c15",
    "level": 1,
    "bonus": "blue",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 3
    }
  },
  {
    "id": "c16",
    "level": 1,
    "bonus": "blue",
    "points": 1,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 4,
      "black": 0
    }
  },
  {
    "id": "c17",
    "level": 1,
    "bonus": "white",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 1,
      "green": 1,
      "red": 1,
      "black": 1
    }
  },
  {
    "id": "c18",
    "level": 1,
    "bonus": "white",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 1,
      "green": 2,
      "red": 1,
      "black": 1
    }
  },
  {
    "id": "c19",
    "level": 1,
    "bonus": "white",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 2,
      "green": 2,
      "red": 0,
      "black": 1
    }
  },
  {
    "id": "c20",
    "level": 1,
    "bonus": "white",
    "points": 0,
    "cost": {
      "white": 3,
      "blue": 1,
      "green": 0,
      "red": 0,
      "black": 1
    }
  },
  {
    "id": "c21",
    "level": 1,
    "bonus": "white",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 2,
      "black": 1
    }
  },
  {
    "id": "c22",
    "level": 1,
    "bonus": "white",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 2,
      "green": 0,
      "red": 0,
      "black": 2
    }
  },
  {
    "id": "c23",
    "level": 1,
    "bonus": "white",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 3,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c24",
    "level": 1,
    "bonus": "white",
    "points": 1,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 4,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c25",
    "level": 1,
    "bonus": "green",
    "points": 0,
    "cost": {
      "white": 1,
      "blue": 1,
      "green": 0,
      "red": 1,
      "black": 1
    }
  },
  {
    "id": "c26",
    "level": 1,
    "bonus": "green",
    "points": 0,
    "cost": {
      "white": 1,
      "blue": 1,
      "green": 0,
      "red": 1,
      "black": 2
    }
  },
  {
    "id": "c27",
    "level": 1,
    "bonus": "green",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 1,
      "green": 0,
      "red": 2,
      "black": 2
    }
  },
  {
    "id": "c28",
    "level": 1,
    "bonus": "green",
    "points": 0,
    "cost": {
      "white": 1,
      "blue": 3,
      "green": 1,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c29",
    "level": 1,
    "bonus": "green",
    "points": 0,
    "cost": {
      "white": 2,
      "blue": 1,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c30",
    "level": 1,
    "bonus": "green",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 2,
      "green": 0,
      "red": 2,
      "black": 0
    }
  },
  {
    "id": "c31",
    "level": 1,
    "bonus": "green",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 3,
      "black": 0
    }
  },
  {
    "id": "c32",
    "level": 1,
    "bonus": "green",
    "points": 1,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 4
    }
  },
  {
    "id": "c33",
    "level": 1,
    "bonus": "red",
    "points": 0,
    "cost": {
      "white": 1,
      "blue": 1,
      "green": 1,
      "red": 0,
      "black": 1
    }
  },
  {
    "id": "c34",
    "level": 1,
    "bonus": "red",
    "points": 0,
    "cost": {
      "white": 2,
      "blue": 1,
      "green": 1,
      "red": 0,
      "black": 1
    }
  },
  {
    "id": "c35",
    "level": 1,
    "bonus": "red",
    "points": 0,
    "cost": {
      "white": 2,
      "blue": 0,
      "green": 1,
      "red": 0,
      "black": 2
    }
  },
  {
    "id": "c36",
    "level": 1,
    "bonus": "red",
    "points": 0,
    "cost": {
      "white": 1,
      "blue": 0,
      "green": 0,
      "red": 1,
      "black": 3
    }
  },
  {
    "id": "c37",
    "level": 1,
    "bonus": "red",
    "points": 0,
    "cost": {
      "white": 0,
      "blue": 2,
      "green": 1,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c38",
    "level": 1,
    "bonus": "red",
    "points": 0,
    "cost": {
      "white": 2,
      "blue": 0,
      "green": 0,
      "red": 2,
      "black": 0
    }
  },
  {
    "id": "c39",
    "level": 1,
    "bonus": "red",
    "points": 0,
    "cost": {
      "white": 3,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c40",
    "level": 1,
    "bonus": "red",
    "points": 1,
    "cost": {
      "white": 4,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c41",
    "level": 2,
    "bonus": "black",
    "points": 1,
    "cost": {
      "white": 3,
      "blue": 2,
      "green": 2,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c42",
    "level": 2,
    "bonus": "black",
    "points": 1,
    "cost": {
      "white": 3,
      "blue": 0,
      "green": 3,
      "red": 0,
      "black": 2
    }
  },
  {
    "id": "c43",
    "level": 2,
    "bonus": "black",
    "points": 2,
    "cost": {
      "white": 0,
      "blue": 1,
      "green": 4,
      "red": 2,
      "black": 0
    }
  },
  {
    "id": "c44",
    "level": 2,
    "bonus": "black",
    "points": 2,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 5,
      "red": 3,
      "black": 0
    }
  },
  {
    "id": "c45",
    "level": 2,
    "bonus": "black",
    "points": 2,
    "cost": {
      "white": 5,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c46",
    "level": 2,
    "bonus": "black",
    "points": 3,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 6
    }
  },
  {
    "id": "c47",
    "level": 2,
    "bonus": "blue",
    "points": 1,
    "cost": {
      "white": 0,
      "blue": 2,
      "green": 2,
      "red": 3,
      "black": 0
    }
  },
  {
    "id": "c48",
    "level": 2,
    "bonus": "blue",
    "points": 1,
    "cost": {
      "white": 0,
      "blue": 2,
      "green": 3,
      "red": 0,
      "black": 3
    }
  },
  {
    "id": "c49",
    "level": 2,
    "bonus": "blue",
    "points": 2,
    "cost": {
      "white": 5,
      "blue": 3,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c50",
    "level": 2,
    "bonus": "blue",
    "points": 2,
    "cost": {
      "white": 2,
      "blue": 0,
      "green": 0,
      "red": 1,
      "black": 4
    }
  },
  {
    "id": "c51",
    "level": 2,
    "bonus": "blue",
    "points": 2,
    "cost": {
      "white": 0,
      "blue": 5,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c52",
    "level": 2,
    "bonus": "blue",
    "points": 3,
    "cost": {
      "white": 0,
      "blue": 6,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c53",
    "level": 2,
    "bonus": "white",
    "points": 1,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 3,
      "red": 2,
      "black": 2
    }
  },
  {
    "id": "c54",
    "level": 2,
    "bonus": "white",
    "points": 1,
    "cost": {
      "white": 2,
      "blue": 3,
      "green": 0,
      "red": 3,
      "black": 0
    }
  },
  {
    "id": "c55",
    "level": 2,
    "bonus": "white",
    "points": 2,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 1,
      "red": 4,
      "black": 2
    }
  },
  {
    "id": "c56",
    "level": 2,
    "bonus": "white",
    "points": 2,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 5,
      "black": 3
    }
  },
  {
    "id": "c57",
    "level": 2,
    "bonus": "white",
    "points": 2,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 5,
      "black": 0
    }
  },
  {
    "id": "c58",
    "level": 2,
    "bonus": "white",
    "points": 3,
    "cost": {
      "white": 6,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c59",
    "level": 2,
    "bonus": "green",
    "points": 1,
    "cost": {
      "white": 3,
      "blue": 0,
      "green": 2,
      "red": 3,
      "black": 0
    }
  },
  {
    "id": "c60",
    "level": 2,
    "bonus": "green",
    "points": 1,
    "cost": {
      "white": 2,
      "blue": 3,
      "green": 0,
      "red": 0,
      "black": 2
    }
  },
  {
    "id": "c61",
    "level": 2,
    "bonus": "green",
    "points": 2,
    "cost": {
      "white": 4,
      "blue": 2,
      "green": 0,
      "red": 0,
      "black": 1
    }
  },
  {
    "id": "c62",
    "level": 2,
    "bonus": "green",
    "points": 2,
    "cost": {
      "white": 0,
      "blue": 5,
      "green": 3,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c63",
    "level": 2,
    "bonus": "green",
    "points": 2,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 5,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c64",
    "level": 2,
    "bonus": "green",
    "points": 3,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 6,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c65",
    "level": 2,
    "bonus": "red",
    "points": 1,
    "cost": {
      "white": 2,
      "blue": 0,
      "green": 0,
      "red": 2,
      "black": 3
    }
  },
  {
    "id": "c66",
    "level": 2,
    "bonus": "red",
    "points": 1,
    "cost": {
      "white": 0,
      "blue": 3,
      "green": 0,
      "red": 2,
      "black": 3
    }
  },
  {
    "id": "c67",
    "level": 2,
    "bonus": "red",
    "points": 2,
    "cost": {
      "white": 1,
      "blue": 4,
      "green": 2,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c68",
    "level": 2,
    "bonus": "red",
    "points": 2,
    "cost": {
      "white": 3,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 5
    }
  },
  {
    "id": "c69",
    "level": 2,
    "bonus": "red",
    "points": 2,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 5
    }
  },
  {
    "id": "c70",
    "level": 2,
    "bonus": "red",
    "points": 3,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 6,
      "black": 0
    }
  },
  {
    "id": "c71",
    "level": 3,
    "bonus": "black",
    "points": 3,
    "cost": {
      "white": 3,
      "blue": 3,
      "green": 5,
      "red": 3,
      "black": 0
    }
  },
  {
    "id": "c72",
    "level": 3,
    "bonus": "black",
    "points": 4,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 7,
      "black": 0
    }
  },
  {
    "id": "c73",
    "level": 3,
    "bonus": "black",
    "points": 4,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 3,
      "red": 6,
      "black": 3
    }
  },
  {
    "id": "c74",
    "level": 3,
    "bonus": "black",
    "points": 5,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 7,
      "black": 3
    }
  },
  {
    "id": "c75",
    "level": 3,
    "bonus": "blue",
    "points": 3,
    "cost": {
      "white": 3,
      "blue": 0,
      "green": 3,
      "red": 3,
      "black": 5
    }
  },
  {
    "id": "c76",
    "level": 3,
    "bonus": "blue",
    "points": 4,
    "cost": {
      "white": 7,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c77",
    "level": 3,
    "bonus": "blue",
    "points": 4,
    "cost": {
      "white": 6,
      "blue": 3,
      "green": 0,
      "red": 0,
      "black": 3
    }
  },
  {
    "id": "c78",
    "level": 3,
    "bonus": "blue",
    "points": 5,
    "cost": {
      "white": 7,
      "blue": 3,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c79",
    "level": 3,
    "bonus": "white",
    "points": 3,
    "cost": {
      "white": 0,
      "blue": 3,
      "green": 3,
      "red": 5,
      "black": 3
    }
  },
  {
    "id": "c80",
    "level": 3,
    "bonus": "white",
    "points": 4,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 7
    }
  },
  {
    "id": "c81",
    "level": 3,
    "bonus": "white",
    "points": 4,
    "cost": {
      "white": 3,
      "blue": 0,
      "green": 0,
      "red": 3,
      "black": 6
    }
  },
  {
    "id": "c82",
    "level": 3,
    "bonus": "white",
    "points": 5,
    "cost": {
      "white": 3,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 7
    }
  },
  {
    "id": "c83",
    "level": 3,
    "bonus": "green",
    "points": 3,
    "cost": {
      "white": 5,
      "blue": 3,
      "green": 0,
      "red": 3,
      "black": 3
    }
  },
  {
    "id": "c84",
    "level": 3,
    "bonus": "green",
    "points": 4,
    "cost": {
      "white": 0,
      "blue": 7,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c85",
    "level": 3,
    "bonus": "green",
    "points": 4,
    "cost": {
      "white": 3,
      "blue": 6,
      "green": 3,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c86",
    "level": 3,
    "bonus": "green",
    "points": 5,
    "cost": {
      "white": 0,
      "blue": 7,
      "green": 3,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c87",
    "level": 3,
    "bonus": "red",
    "points": 3,
    "cost": {
      "white": 3,
      "blue": 5,
      "green": 3,
      "red": 0,
      "black": 3
    }
  },
  {
    "id": "c88",
    "level": 3,
    "bonus": "red",
    "points": 4,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 7,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "c89",
    "level": 3,
    "bonus": "red",
    "points": 4,
    "cost": {
      "white": 0,
      "blue": 3,
      "green": 6,
      "red": 3,
      "black": 0
    }
  },
  {
    "id": "c90",
    "level": 3,
    "bonus": "red",
    "points": 5,
    "cost": {
      "white": 0,
      "blue": 0,
      "green": 7,
      "red": 3,
      "black": 0
    }
  }
];

const NOBLES = [
  {
    "id": "n01",
    "name": "安妮女皇",
    "title": "英国女王",
    "points": 3,
    "req": {
      "white": 3,
      "blue": 3,
      "green": 3,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "n02",
    "name": "伊丽莎白",
    "title": "奥地利王后",
    "points": 3,
    "req": {
      "white": 3,
      "blue": 3,
      "green": 0,
      "red": 0,
      "black": 3
    }
  },
  {
    "id": "n03",
    "name": "伊莎贝拉",
    "title": "卡斯蒂利亚女王",
    "points": 3,
    "req": {
      "white": 4,
      "blue": 0,
      "green": 0,
      "red": 0,
      "black": 4
    }
  },
  {
    "id": "n04",
    "name": "查理五世",
    "title": "神圣罗马皇帝",
    "points": 3,
    "req": {
      "white": 3,
      "blue": 0,
      "green": 0,
      "red": 3,
      "black": 3
    }
  },
  {
    "id": "n05",
    "name": "美第奇",
    "title": "佛罗伦萨公爵",
    "points": 3,
    "req": {
      "white": 0,
      "blue": 4,
      "green": 4,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "n06",
    "name": "弗朗索瓦",
    "title": "法国国王",
    "points": 3,
    "req": {
      "white": 0,
      "blue": 0,
      "green": 3,
      "red": 3,
      "black": 3
    }
  },
  {
    "id": "n07",
    "name": "亨利八世",
    "title": "英格兰国王",
    "points": 3,
    "req": {
      "white": 0,
      "blue": 0,
      "green": 0,
      "red": 4,
      "black": 4
    }
  },
  {
    "id": "n08",
    "name": "玛丽女王",
    "title": "苏格兰女王",
    "points": 3,
    "req": {
      "white": 0,
      "blue": 0,
      "green": 4,
      "red": 4,
      "black": 0
    }
  },
  {
    "id": "n09",
    "name": "马基雅维利",
    "title": "政治思想家",
    "points": 3,
    "req": {
      "white": 4,
      "blue": 4,
      "green": 0,
      "red": 0,
      "black": 0
    }
  },
  {
    "id": "n10",
    "name": "苏莱曼",
    "title": "奥斯曼苏丹",
    "points": 3,
    "req": {
      "white": 0,
      "blue": 3,
      "green": 3,
      "red": 3,
      "black": 0
    }
  }
];

module.exports = { GEM_COLORS, ALL_TOKEN_COLORS, GEM_META, DEVELOPMENT_CARDS, NOBLES };
