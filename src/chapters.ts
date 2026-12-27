import {platforms, type Rect} from './world';
import type {CharacterKind} from './character';

export type ChapterId = 1 | 2 | 3;
export type EnemyKind = Exclude<CharacterKind, 'player'>;
export type EnemySpawn = {x:number;floor:number;kind:EnemyKind};
export type Chapter = {
  id:ChapterId; roman:string; title:string; chinese:string; subtitle:string; intro:string;
  width:number; platforms:Rect[]; enemies:EnemySpawn[]; checkpoints:number[];
  seal:Rect; exit:number; exitAction:string; boss:EnemyKind; bossName:string;
  hazards:Rect[]; skiffs:Rect[]; tip:string;
  locations:{start:number; name:string; objective:string}[];
};

export const chapters:Record<ChapterId,Chapter> = {
  1:{
    id:1, roman:'I', title:'The Silent Pass', chinese:'寂静山径',
    subtitle:'One blade. A broken oath.\nA mountain that remembers.',
    intro:'Cross the abandoned mountain pass, defeat the Keeper, and ring the bell to open the temple road.',
    tip:'A / D  move     SPACE  double jump     J  strike     L  parry the amber flash',
    locations:[
      {start:0, name:'MISTVEIL PASS', objective:'Reach the mountain bell'},
      {start:1650, name:'THE LANTERN PATH', objective:'Reach the mountain bell'},
      {start:3400, name:'COURT OF THE SILENT BELL', objective:'Defeat the Keeper'},
    ],
    width:4800, platforms, hazards:[], skiffs:[],
    enemies:[
      {x:630,floor:480,kind:'swordsman'},{x:1130,floor:350,kind:'archer'},
      {x:1460,floor:480,kind:'shade'},{x:1940,floor:480,kind:'swordsman'},
      {x:2190,floor:300,kind:'archer'},{x:2790,floor:480,kind:'shade'},
      {x:3180,floor:480,kind:'swordsman'},{x:4070,floor:480,kind:'boss'},
    ],
    checkpoints:[1810], seal:{x:1395,y:230,w:30,h:55}, exit:4570, exitAction:'Ring the bell',
    boss:'boss', bossName:'KEEPER OF THE BELL',
  },
  2:{
    id:2, roman:'II', title:'Temple of Embers', chinese:'余烬古殿',
    subtitle:'Beyond the bell, a hidden temple.\nAn oath beneath the ashes.',
    intro:'Enter the candlelit halls. Cross the incense furnaces, break the temple guard, and reclaim the oath from the Ashen Abbot.',
    tip:'TEMPLE OF EMBERS · Jump furnace grates · Parry chi bolts · Rest at lanterns with F',
    locations:[
      {start:0, name:'THE INCENSE HALL', objective:'Cross the halls · Beware the furnaces'},
      {start:2200, name:'GALLERY OF BROKEN OATHS', objective:'Cross the halls · Beware the furnaces'},
      {start:4200, name:'THE EMBER SANCTUM', objective:'Defeat the Abbot'},
    ],
    width:5600, skiffs:[],
    platforms:[
      {x:0,y:480,w:1000,h:150},{x:1120,y:480,w:930,h:150},{x:2220,y:480,w:930,h:150},
      {x:3280,y:480,w:2320,h:150},{x:460,y:375,w:180,h:22},{x:740,y:300,w:170,h:22},
      {x:1020,y:350,w:170,h:22},{x:1280,y:345,w:230,h:22},{x:1610,y:280,w:180,h:22},
      {x:1900,y:365,w:180,h:22},{x:2130,y:310,w:160,h:22},{x:2680,y:370,w:200,h:22},
      {x:2950,y:285,w:190,h:22},{x:3180,y:350,w:180,h:22},{x:3520,y:360,w:190,h:22},
    ],
    enemies:[
      {x:530,floor:480,kind:'spear'},{x:800,floor:300,kind:'acolyte'},
      {x:1210,floor:480,kind:'shade'},{x:1530,floor:480,kind:'spear'},
      {x:1690,floor:280,kind:'acolyte'},{x:2340,floor:480,kind:'spear'},
      {x:2790,floor:370,kind:'archer'},{x:2980,floor:480,kind:'shade'},
      {x:3420,floor:480,kind:'spear'},{x:3590,floor:360,kind:'acolyte'},
      {x:3950,floor:480,kind:'swordsman'},{x:4740,floor:480,kind:'abbot'},
    ],
    checkpoints:[2480,4170], seal:{x:3030,y:230,w:30,h:55}, exit:5350, exitAction:'Reclaim the oath',
    boss:'abbot', bossName:'THE ASHEN ABBOT',
    hazards:[{x:1390,y:432,w:85,h:48},{x:2760,y:432,w:85,h:48},{x:3670,y:432,w:85,h:48}],
  },
  3:{
    id:3, roman:'III', title:'Moonfall Crossing', chinese:'月落津',
    subtitle:'A river of names.\nOne boat before the dawn.',
    intro:'The temple ledger names the boatmen who ferried the refugees. Follow the lanterns across the river and face the Tide Marshal before he takes the last ferry.',
    tip:'MOONFALL CROSSING · Jump when skiff ropes flash gold · Climb the roofs for jade',
    locations:[
      {start:0, name:'LANTERN QUAY', objective:'Cross the skiffs · Jump when ropes flash'},
      {start:2050, name:'THE SILK MARKET', objective:'Follow the skiffs or climb the roofs'},
      {start:4280, name:'FLOODGATE ROAD', objective:'Find the lantern before the ferry'},
      {start:5420, name:'LAST FERRY', objective:'Defeat the Tide Marshal'},
    ],
    width:6800, hazards:[],
    // Permanent quays and the high route. The middle seal is too high for a jump from a skiff.
    platforms:[
      {x:0,y:480,w:920,h:160},{x:1340,y:480,w:1020,h:160},
      {x:2930,y:480,w:980,h:160},{x:4330,y:480,w:2470,h:160},
      {x:430,y:380,w:185,h:22},{x:680,y:298,w:180,h:22},{x:988,y:346,w:190,h:22},
      {x:1330,y:364,w:190,h:22},{x:1780,y:355,w:190,h:22},
      {x:2070,y:380,w:160,h:22},{x:2290,y:302,w:162,h:22},
      {x:2540,y:235,w:150,h:22},{x:2790,y:193,w:170,h:22},
      {x:3080,y:277,w:150,h:22},{x:3340,y:342,w:195,h:22},
      {x:3650,y:377,w:160,h:22},{x:3910,y:307,w:205,h:22},
      {x:4210,y:350,w:190,h:22},{x:4670,y:352,w:185,h:22},
    ],
    skiffs:[
      {x:1020,y:480,w:220,h:22},{x:2450,y:480,w:140,h:22},
      {x:2670,y:480,w:160,h:22},{x:4010,y:480,w:200,h:22},
    ],
    enemies:[
      {x:540,floor:480,kind:'reaver'},{x:770,floor:298,kind:'archer'},
      {x:1480,floor:480,kind:'spear'},{x:1670,floor:480,kind:'shade'},
      {x:1860,floor:355,kind:'acolyte'},{x:2320,floor:302,kind:'swordsman'},
      {x:3060,floor:480,kind:'reaver'},{x:3140,floor:277,kind:'archer'},
      {x:3420,floor:342,kind:'acolyte'},{x:3580,floor:480,kind:'spear'},
      {x:4490,floor:480,kind:'reaver'},{x:4750,floor:352,kind:'acolyte'},
      {x:4860,floor:480,kind:'swordsman'},{x:6060,floor:480,kind:'marshal'},
    ],
    checkpoints:[2120,5240], seal:{x:2860,y:138,w:30,h:55},
    exit:6540, exitAction:'Board the ferry', boss:'marshal', bossName:'THE TIDE MARSHAL',
  },
};
