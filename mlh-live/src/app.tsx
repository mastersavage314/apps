import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  useGrokTheme,
  type ChangeEvent,
  type CSSProperties,
  type ReactNode,
} from "grok/canvas";

type Conf = "AHC" | "NHC";
type Div = "East" | "North" | "South" | "West";
type Tab = "home" | "scores" | "standings" | "schedule" | "playoffs" | "league" | "teams" | "scoreboard" | "rules";
type ConfFilter = "all" | Conf;
type Side = "a" | "b";

type Team = {
  id: string;
  city: string;
  nick: string | null;
  code: string;
  conf: Conf;
  div: Div;
  place?: string;
  home?: boolean;
  note?: string;
};

type Result = { w: number; h: string; a: string; hs: number; as: number; hq: number[]; aq: number[]; hot: number; aot: number; ot: number };
type StRow = { id: string; w: number; l: number; pf: number; pa: number; home: string; away: string; dv: string; cf: string; otr: string; strk: string; rk: number };
type MEv = { q: string; c: string; m: boolean; p: number; t: string; sm: number; so: number };
type MLog = { ev: MEv[]; top: { n: string; pos: string; num: number; p: number }[] };
type SGame = { w: number; h: string; a: string; date: string; slot: string; et: string; lt: string; z: string; ms: number };
type Rec = { w: number; l: number; pf: number; pa: number; form: string[]; dv: string; cf: string; home: string; away: string; strk: string; otr: string; rk: number };
type Tally = { td: number; xp: number; conv: number; fg: number; s4: number; s2: number };
const NO_TALLY: Tally = { td: 0, xp: 0, conv: 0, fg: 0, s4: 0, s2: 0 };

const CY = "#6EE7F9";
const BL = "#8B5CF6";
const HOT = "#FF5FA2";
const AMB = "#FFC872";
const GRN = "#5EF2C0";
const INK = "#F5F2FF";
const MUT = "rgba(232,224,255,0.68)";
const DIM = "rgba(232,224,255,0.42)";
const LINE = "rgba(255,255,255,0.11)";
const BG = "#160C38";

const TEAMS: Team[] = [
  { id: "buf", city: "Buffalo", nick: "Wreckers", code: "BUF", conf: "AHC", div: "East" },
  { id: "mia", city: "Miami", nick: "Manatees", code: "MIA", conf: "AHC", div: "East" },
  { id: "ne", city: "New England", nick: "Ramparts", code: "NEW", conf: "AHC", div: "East" },
  { id: "ny-ahc", city: "New York", nick: "Stealth Bombers", code: "NYS", conf: "AHC", div: "East" },
  { id: "pit", city: "Pittsburgh", nick: "Bessemers", code: "PIT", conf: "AHC", div: "North" },
  { id: "cle", city: "Cleveland", nick: "Freighters", code: "CLE", conf: "AHC", div: "North" },
  { id: "cin", city: "Cincinnati", nick: "Monarchs", code: "CIN", conf: "AHC", div: "North" },
  { id: "bal", city: "Baltimore", nick: "Clippers", code: "BAL", conf: "AHC", div: "North" },
  { id: "hou", city: "Houston", nick: "Wildcatters", code: "HOU", conf: "AHC", div: "South" },
  { id: "ind", city: "Indianapolis", nick: "Turbos", code: "IND", conf: "AHC", div: "South" },
  { id: "jax", city: "Jacksonville", nick: "Hammerheads", code: "JAX", conf: "AHC", div: "South" },
  { id: "ten", city: "Tennessee", nick: "Moonshiners", code: "TEN", conf: "AHC", div: "South" },
  { id: "sel", city: "Selvak", nick: "Talus", code: "SEL", conf: "AHC", div: "West", place: "Tayanoa (TY)" },
  { id: "den", city: "Denver", nick: "Hogbacks", code: "DEN", conf: "AHC", div: "West" },
  { id: "lv", city: "Las Vegas", nick: "Sidewinders", code: "LVG", conf: "AHC", div: "West" },
  { id: "sd", city: "San Diego", nick: "Tsunamis", code: "SDG", conf: "AHC", div: "West" },
  { id: "dal", city: "Dallas", nick: "Lonestars", code: "DAL", conf: "NHC", div: "East" },
  { id: "ny-nhc", city: "New York", nick: "Juggernauts", code: "NYJ", conf: "NHC", div: "East" },
  { id: "phi", city: "Philadelphia", nick: "Founders", code: "PHI", conf: "NHC", div: "East" },
  { id: "was", city: "Washington", nick: "Marshals", code: "WAS", conf: "NHC", div: "East" },
  { id: "chi", city: "Chicago", nick: "Inferno", code: "CHI", conf: "NHC", div: "North" },
  { id: "det", city: "Detroit", nick: "Torque", code: "DET", conf: "NHC", div: "North" },
  { id: "min", city: "Minnesota", nick: "Bunyans", code: "MIN", conf: "NHC", div: "North" },
  { id: "mil", city: "Milwaukee", nick: "Throttle", code: "MIL", conf: "NHC", div: "North" },
  { id: "atl", city: "Atlanta", nick: "Phoenix", code: "ATL", conf: "NHC", div: "South" },
  { id: "car", city: "Carolina", nick: "Blackbeards", code: "CAR", conf: "NHC", div: "South" },
  { id: "no", city: "New Orleans", nick: "Krewe", code: "NOL", conf: "NHC", div: "South" },
  { id: "tb", city: "Tampa Bay", nick: "Waterspouts", code: "TPA", conf: "NHC", div: "South" },
  { id: "sum", city: "Summitbrook", nick: "Moraine", code: "SUM", conf: "NHC", div: "West", place: "Tayanoa (TY)", home: true },
  { id: "sea", city: "Seattle", nick: "Undertow", code: "SEA", conf: "NHC", div: "West" },
  { id: "sj", city: "San Jose", nick: "Specters", code: "SJS", conf: "NHC", div: "West", note: "Winchester Mystery House theme" },
  { id: "la", city: "Los Angeles", nick: "Tremors", code: "LAX", conf: "NHC", div: "West" },
];

const DIVS: { conf: Conf; div: Div }[] = [
  { conf: "AHC", div: "East" },
  { conf: "AHC", div: "North" },
  { conf: "AHC", div: "South" },
  { conf: "AHC", div: "West" },
  { conf: "NHC", div: "East" },
  { conf: "NHC", div: "North" },
  { conf: "NHC", div: "South" },
  { conf: "NHC", div: "West" },
];

const CONF_NAME: { [k: string]: string } = {
  AHC: "American Harrow Conference",
  NHC: "National Harrow Conference",
};

const TEAM_BY_ID: { [id: string]: Team } = Object.fromEntries(TEAMS.map((t) => [t.id, t]));
const NAMED_COUNT = TEAMS.filter((t) => t.nick !== null).length;

function teamName(t: Team): string {
  return t.nick ? `${t.city} ${t.nick}` : `${t.city} (nickname TBD)`;
}
function nameOf(id: string, fallback: string): string {
  const t = TEAM_BY_ID[id];
  return t ? teamName(t) : fallback;
}
type Palette = {
  primary: string;
  secondary: string;
  accent: string;
  accent2: string;
  trim: string;
  ink: string;
  label: string;
};

const INK_ON = "#F3F6FA";
const MO_GRA = "#2A2E33";
const MO_GLC = "#163A5C";
const MO_CY = "#3DD6E8";
const MO_RST = "#B44A32";
const MO_GUN = "#5C6670";

const PALETTES: { [id: string]: Palette } = {
  buf: { primary: "#0E0E10", secondary: "#5C6B78", accent: "#FF6A00", accent2: "#5C6B78", trim: "#8A96A0", ink: INK_ON, label: "Wrecking-ball steel, hazard orange, black" },
  mia: { primary: "#146E68", secondary: "#1A7F78", accent: "#E46B78", accent2: "#E46B78", trim: "#E8EEF0", ink: INK_ON, label: "Seafoam teal, coral pink, white" },
  ne: { primary: "#0A1C40", secondary: "#8E2A2A", accent: "#C44A4A", accent2: "#D9C7A0", trim: "#D9C7A0", ink: INK_ON, label: "Navy, brick red, parchment" },
  "ny-ahc": { primary: "#121214", secondary: "#1C1E22", accent: "#3C8F4A", accent2: "#5C6670", trim: "#5C6670", ink: INK_ON, label: "Matte black, gunmetal, radar green" },
  pit: { primary: "#1A1A1C", secondary: "#2A2C2E", accent: "#E24E00", accent2: "#C9A227", trim: "#C9A227", ink: INK_ON, label: "Molten orange, charcoal, gold" },
  cle: { primary: "#1A4A62", secondary: "#8A3A20", accent: "#D4A07A", accent2: "#E2D3B8", trim: "#E2D3B8", ink: INK_ON, label: "Lake blue, rust, cream" },
  cin: { primary: "#4A1878", secondary: "#2E0F4C", accent: "#C9A227", accent2: "#C9A227", trim: "#E8EEF0", ink: INK_ON, label: "Royal purple, gold, white" },
  bal: { primary: "#0A1C38", secondary: "#08142C", accent: "#B01030", accent2: "#B01030", trim: "#E8EEF0", ink: INK_ON, label: "Nautical navy, sail white, crimson" },
  hou: { primary: "#12100E", secondary: "#1A1614", accent: "#C41E3A", accent2: "#A8B0B8", trim: "#A8B0B8", ink: INK_ON, label: "Crude black, derrick red, silver" },
  ind: { primary: "#101010", secondary: "#2A2400", accent: "#E0B800", accent2: "#E0B800", trim: "#E8EEF0", ink: INK_ON, label: "Racing yellow, black, checkered white" },
  jax: { primary: "#0A3558", secondary: "#3A4550", accent: "#A8E000", accent2: "#5A6570", trim: "#5A6570", ink: INK_ON, label: "Deep ocean blue, shark gray, electric lime" },
  ten: { primary: "#2A2624", secondary: "#3A3028", accent: "#C47214", accent2: "#B87333", trim: "#B87333", ink: INK_ON, label: "Mason-jar amber, smoky charcoal, copper" },
  sel: { primary: "#3A4450", secondary: "#2A6B48", accent: "#3E8A5C", accent2: "#4E5964", trim: "#E8EEF0", ink: INK_ON, label: "Slate gray, alpine green, white" },
  den: { primary: "#0C1630", secondary: "#8E2A24", accent: "#C4A06A", accent2: "#C4A06A", trim: "#C4A06A", ink: INK_ON, label: "Red-rock crimson, sandstone tan, midnight navy" },
  lv: { primary: "#0E0E10", secondary: "#3A1028", accent: "#E01488", accent2: "#C9B896", trim: "#C9B896", ink: INK_ON, label: "Neon magenta, desert sand, black" },
  sd: { primary: "#0C555C", secondary: "#083E44", accent: "#C9A44C", accent2: "#C9A44C", trim: "#E8EEF0", ink: INK_ON, label: "Deep teal, white, sand gold" },
  dal: { primary: "#8A1C1C", secondary: "#3A6B8C", accent: "#5A8CB0", accent2: "#3A6B8C", trim: "#E8EEF0", ink: INK_ON, label: "Texas brick red, steel blue, white" },
  "ny-nhc": { primary: "#0E0E10", secondary: "#0A6B44", accent: "#1FA86A", accent2: "#B0B6BC", trim: "#B0B6BC", ink: INK_ON, label: "Emerald green, black, silver" },
  phi: { primary: "#1C3A6E", secondary: "#142848", accent: "#C9A227", accent2: "#CDB48A", trim: "#CDB48A", ink: INK_ON, label: "Colonial blue, buff, gold" },
  was: { primary: "#0E0E10", secondary: "#6B1228", accent: "#C9A227", accent2: "#C9A227", trim: "#C9A227", ink: INK_ON, label: "Badge gold, black, burgundy" },
  chi: { primary: "#0E0E10", secondary: "#8A1212", accent: "#D41515", accent2: "#E24E00", trim: "#E24E00", ink: INK_ON, label: "Flame red, ember orange, black" },
  det: { primary: "#0E0E10", secondary: "#1A4A88", accent: "#4A7AD4", accent2: "#7A8490", trim: "#7A8490", ink: INK_ON, label: "Chrome silver, motor blue, black" },
  min: { primary: "#1A4A2C", secondary: "#8E1A1A", accent: "#2A4A88", accent2: "#3A6AB0", trim: "#2A4A88", ink: INK_ON, label: "Lumberjack red, forest green, blue-ox blue" },
  mil: { primary: "#0E0E10", secondary: "#6B3F24", accent: "#C48A4A", accent2: "#7A8490", trim: "#7A8490", ink: INK_ON, label: "Black, saddle-leather brown, chrome" },
  atl: { primary: "#0E0E10", secondary: "#8A1428", accent: "#D4A017", accent2: "#C41E3A", trim: "#D4A017", ink: INK_ON, label: "Phoenix gold, scarlet, black" },
  car: { primary: "#0E0E10", secondary: "#141618", accent: "#1A8A80", accent2: "#1A8A80", trim: "#E6E0D4", ink: INK_ON, label: "Black, bone white, Caribbean teal" },
  no: { primary: "#5A1878", secondary: "#1C8A38", accent: "#D4AF37", accent2: "#D4AF37", trim: "#D4AF37", ink: INK_ON, label: "Mardi Gras purple, green, gold" },
  tb: { primary: "#3E4A54", secondary: "#2A333C", accent: "#2AB3C0", accent2: "#2AB3C0", trim: "#E8EEF0", ink: INK_ON, label: "Storm gray, aqua, white" },
  sum: { primary: MO_GRA, secondary: MO_GLC, accent: MO_CY, accent2: MO_RST, trim: MO_GUN, ink: INK_ON, label: "Charcoal granite, deep glacier blue, glacier cyan, iron-oxide rust, gunmetal trim" },
  sea: { primary: "#071226", secondary: "#0A1A30", accent: "#2E9A58", accent2: "#1A5C38", trim: "#E6EEF0", ink: INK_ON, label: "Abyss navy, kelp green, foam white" },
  sj: { primary: "#3D1F5C", secondary: "#0C0A10", accent: "#9B6BC4", accent2: "#9B6BC4", trim: "#E8E4DC", ink: INK_ON, label: "Ghost white, Victorian purple, black" },
  la: { primary: "#101010", secondary: "#1A0A0A", accent: "#D4A017", accent2: "#C41E1E", trim: "#C41E1E", ink: INK_ON, label: "Fault-line black, quake gold, lava red" },
};

type SkedRow = { wk: number; date: string; opp: string | null; ha: "H" | "A" | "BYE"; g: SGame | null };

// ---- CANON DATA: generated by /workspace/misu/mlh_2027/export_page_data.py; 34-game schedule from build.py, Dec 27 2026 (do not hand-edit) ----
const SIMMED: number[] = [];
const SCHED_RAW = "1,ne,mil;1,ny-ahc,jax;1,cin,pit;1,dal,buf;1,chi,was;1,min,mia;1,car,ny-nhc;1,no,phi;1,sel,den;1,sj,bal;1,hou,sd;1,lv,cle;1,la,det;1,ind,ten;1,sea,sum;1,tb,atl;2,jax,bal;2,car,den;2,pit,det;2,dal,lv;2,ten,cin;2,sj,was;2,chi,ny-ahc;2,sd,sel;2,bal,ne;2,la,car;2,den,sea;2,lv,mil;2,sum,atl;2,buf,ind;2,cle,mia;2,jax,ny-nhc;2,tb,pit;2,cin,sj;2,phi,dal;2,was,no;2,hou,ten;2,det,min;3,ny-ahc,sd;3,bal,chi;3,mia,sea;3,ne,la;3,was,cin;3,jax,sum;3,mil,car;3,sel,tb;3,no,den;3,ny-ahc,ny-nhc;3,phi,buf;3,mia,ne;3,det,was;3,ind,jax;3,chi,mil;3,hou,atl;3,pit,sea;3,cle,cin;3,bal,la;3,car,sj;3,dal,ten;3,min,sd;3,sum,sel;3,lv,den;3,no,tb;4,det,ind;4,jax,mil;4,cin,phi;4,ny-ahc,car;4,mia,sj;4,chi,pit;4,la,buf;4,sea,ten;4,den,sum;4,sd,lv;4,cin,ny-ahc;4,ne,cle;4,ind,car;4,phi,det;4,la,pit;4,jax,sel;4,ny-nhc,mia;4,mil,buf;4,ten,was;4,dal,hou;4,atl,bal;4,tb,sea;4,sj,no;4,min,chi;5,ind,cle;5,ne,lv;5,bal,dal;5,buf,sd;5,mia,atl;5,pit,ten;5,no,sel;5,sum,ny-nhc;5,tb,cin;5,mil,la;5,jax,lv;5,cle,sj;5,pit,bal;5,sea,no;5,sd,chi;5,ny-nhc,ne;5,det,sum;5,sel,hou;5,den,min;5,atl,dal;5,mia,buf;5,ten,ind;6,cin,jax;6,phi,sj;6,tb,mil;6,lv,car;6,bal,hou;6,ne,sum;6,was,sea;6,chi,cle;6,dal,pit;6,den,ny-ahc;6,atl,la;6,no,cin;6,jax,mia;6,dal,chi;6,ten,ny-ahc;6,sum,sj;6,pit,ne;6,bal,tb;6,hou,den;6,car,was;6,sea,mil;6,cle,sd;6,sel,lv;6,ind,phi;7,cin,chi;7,ten,det;7,la,jax;7,ny-nhc,den;7,sj,ne;7,sea,hou;7,sel,car;7,was,sd;7,mia,bal;7,pit,no;7,buf,ten;7,dal,min;7,chi,ny-nhc;7,sj,det;7,ne,cin;7,car,sea;7,den,ind;7,lv,la;7,mil,sel;7,was,phi;7,sd,jax;7,ny-ahc,hou;8,cle,min;8,no,mia;8,cin,ind;8,det,tb;8,den,dal;8,lv,buf;8,was,mil;8,car,ten;8,min,sea;8,mia,chi;8,ny-nhc,ind;8,atl,phi;8,no,sum;8,sj,lv;8,ny-ahc,buf;8,det,ne;8,jax,hou;8,tb,dal;8,cin,cle;8,sd,den;9,ind,mil;9,ny-nhc,sea;9,min,car;9,ten,bal;9,la,was;9,sum,mia;9,buf,atl;9,ne,tb;9,dal,sj;9,hou,chi;9,sel,ny-ahc;9,jax,no;9,sum,min;9,pit,mia;9,ny-nhc,det;9,ten,den;9,sea,chi;9,ind,ne;9,mil,dal;9,hou,buf;9,was,ny-ahc;9,atl,sj;9,tb,car;9,sel,la;9,bal,cle;10,min,cin;10,phi,pit;10,sd,no;10,atl,det;10,buf,sum;10,chi,ten;10,sj,ny-nhc;10,mia,ind;10,cin,lv;10,chi,ne;10,det,sea;10,mil,den;10,no,ten;10,la,sd;10,buf,was;10,ny-nhc,tb;10,min,phi;10,sel,sj;10,sum,cle;10,bal,pit;10,car,atl;11,ny-ahc,sea;11,hou,cin;11,lv,no;11,cle,jax;11,ny-nhc,sd;11,was,sum;11,mil,bal;11,den,tb;11,la,mia;11,buf,min;11,det,chi;11,cin,sel;11,cle,pit;11,was,dal;11,sd,mil;11,atl,jax;11,tb,hou;11,den,lv;11,sea,bal;11,phi,ny-nhc;11,no,car;11,mia,ny-ahc;11,sum,la;12,dal,cle;12,ind,chi;12,sel,was;12,pit,hou;12,min,atl;12,sd,phi;12,sea,buf;12,tb,lv;12,jax,dal;12,sel,bal;12,car,cle;12,ten,ne;12,no,la;12,hou,was;12,sj,min;12,pit,sum;12,cin,sea;12,ind,ny-ahc;12,phi,chi;12,atl,tb;12,buf,ny-nhc;12,lv,sd;13,mil,ten;13,hou,det;13,jax,pit;13,bal,was;13,cin,dal;13,la,ind;13,phi,ny-ahc;13,mil,mia;13,ne,hou;13,pit,sel;13,tb,sum;13,sd,sj;13,dal,no;13,atl,ind;13,la,cin;13,cle,den;13,det,buf;13,car,bal;13,was,ny-nhc;13,ten,jax;14,phi,sum;14,chi,tb;14,min,pit;14,sel,ne;14,car,sd;14,ind,sea;14,buf,sj;14,cle,mil;14,den,atl;14,mia,phi;14,ny-ahc,det;14,sum,lv;14,pit,car;14,ind,sel;14,ten,atl;14,sea,cle;14,ne,jax;14,bal,buf;14,tb,was;14,sd,cin;14,min,la;14,sj,den;14,mil,chi;15,det,no;15,phi,lv;15,sea,dal;15,tb,mia;15,was,cle;15,atl,ny-ahc;15,car,ne;15,ny-nhc,bal;15,sj,ten;15,hou,la;15,det,sd;15,den,cin;15,cle,tb;15,was,min;15,buf,ne;15,chi,lv;15,mia,ten;15,ny-ahc,bal;15,no,ny-nhc;15,mil,phi;15,dal,car;15,ind,hou;15,sea,atl;15,la,sj;16,buf,sel;16,cin,det;16,jax,min;16,ne,den;16,lv,was;16,car,chi;16,cle,ny-nhc;16,ny-ahc,no;16,phi,bal;16,mil,hou;16,sum,ind;16,cin,buf;16,lv,pit;16,det,dal;16,min,ny-nhc;16,den,jax;16,sd,ten;16,ny-ahc,mil;16,was,ind;16,car,hou;16,ne,phi;16,bal,no;16,chi,sum;16,sel,cle;16,sj,sea;17,dal,la;17,sd,mia;17,det,jax;17,pit,was;17,tb,ny-ahc;17,mil,atl;17,no,buf;17,ten,min;17,ne,dal;17,sd,bal;17,was,jax;17,min,ny-ahc;17,sj,sum;17,sea,sel;17,buf,pit;17,hou,mia;17,ny-nhc,atl;17,phi,tb;17,la,den;17,ten,lv;17,det,mil;17,car,no;18,sea,ne;18,bal,min;18,ny-nhc,cin;18,atl,lv;18,cle,phi;18,mia,den;18,sum,hou;18,ny-ahc,pit;18,sj,tb;18,la,sea;18,ne,min;18,jax,ind;18,ny-nhc,dal;18,cle,atl;18,phi,hou;18,chi,det;18,den,sd;18,lv,sel;18,bal,cin;18,sum,car;18,buf,mia;19,ind,sj;19,ten,la;19,det,cle;19,ny-ahc,lv;19,phi,sel;19,pit,ny-nhc;19,atl,no;19,chi,sj;19,bal,sum;19,buf,cle;19,hou,ind;19,dal,was;19,la,tb;19,ny-ahc,mia;19,min,mil;19,jax,car;19,sel,ten;19,ny-nhc,phi;19,pit,cin;19,lv,det;20,atl,chi;20,was,den;20,hou,cle;20,sd,ne;20,mia,sel;20,no,min;20,la,phi;20,ind,dal;20,sum,mil;20,pit,sd;20,cin,atl;20,den,sel;20,lv,sea;20,hou,ny-nhc;20,tb,no;20,cle,la;20,jax,ten;20,mia,det;20,ne,ny-ahc;20,chi,min;20,phi,was;21,car,buf;21,ind,pit;21,mil,cin;21,sum,dal;21,ny-ahc,la;21,chi,no;21,min,hou;21,sj,jax;21,lv,ny-nhc;21,det,den;21,ten,tb;21,sel,sd;21,cle,bal;21,phi,car;21,dal,mia;21,atl,pit;21,no,ind;21,sea,sj;21,ny-nhc,mil;21,was,ne;21,min,lv;21,sum,cin;21,la,chi;21,buf,ny-ahc;21,hou,jax;22,car,det;22,den,phi;22,sd,dal;22,bal,ind;22,tb,min;22,atl,ne;22,pit,mil;22,ten,sum;22,sel,ny-nhc;22,no,cle;22,sea,la;22,ny-ahc,dal;22,ind,tb;22,ne,buf;22,sd,sum;22,lv,hou;22,mia,was;22,phi,jax;22,chi,sel;22,ny-nhc,ten;22,mil,sj;22,atl,car;22,min,det;22,den,pit;22,cin,bal;23,buf,tb;23,ne,no;23,sum,ny-ahc;23,cle,ten;23,jax,sea;23,mia,car;23,dal,sel;23,hou,sj;23,sd,atl;23,ny-nhc,la;23,mil,min;23,lv,ind;23,buf,chi;23,bal,den;23,tb,jax;23,dal,phi;23,sea,sd;23,sj,pit;23,cle,ny-ahc;23,ten,hou;23,no,atl;23,cin,car;23,sel,det;23,ne,mia;23,la,sum;23,ny-nhc,was;24,chi,jax;24,min,ind;24,den,buf;24,sea,phi;24,atl,sel;24,det,bal;24,tb,sd;24,no,mil;24,lv,mia;24,sj,ny-ahc;24,pit,cle;24,den,chi;24,jax,buf;24,ind,sd;24,ten,phi;24,mil,det;24,sel,min;24,mia,cin;24,hou,no;24,dal,ny-nhc;24,was,atl;24,car,tb;24,sj,la;24,ny-ahc,ne;24,bal,lv;24,sum,sea";
const KICK_RAW = "2027-03-07,E,1300,1300,ET;2027-03-07,E,1300,1300,ET;2027-03-07,E,1300,1300,ET;2027-03-07,E,1300,1200,CT;2027-03-07,E,1300,1200,CT;2027-03-07,E,1300,1200,CT;2027-03-07,E,1300,1300,ET;2027-03-07,E,1300,1200,CT;2027-03-07,L,1605,1205,CRT;2027-03-07,L,1605,1305,PT;2027-03-07,L,1625,1525,CT;2027-03-07,L,1625,1325,PT;2027-03-07,L,1625,1325,PT;2027-03-07,SNH,2020,2020,ET;2027-03-07,SLT,2230,1930,PT;2027-03-08,MNH,2015,2015,ET;2027-03-10,WED,1900,1900,ET;2027-03-10,WED,1930,1930,ET;2027-03-10,WED,1930,1930,ET;2027-03-10,WED,2030,1930,CT;2027-03-10,WED,2030,1930,CT;2027-03-10,WED,2230,1930,PT;2027-03-12,FRI,2030,1930,CT;2027-03-12,FRI,2200,1900,PT;2027-03-13,SAT,1900,1900,ET;2027-03-13,SAT,2130,1830,PT;2027-03-13,SAT,2200,2000,MT;2027-03-13,SAT,2200,1900,PT;2027-03-14,L,1625,1225,CRT;2027-03-14,E,1300,1300,ET;2027-03-14,E,1300,1300,ET;2027-03-14,E,1300,1300,ET;2027-03-14,E,1300,1300,ET;2027-03-14,L,1605,1605,ET;2027-03-14,L,1625,1625,ET;2027-03-14,L,1625,1625,ET;2027-03-14,SNH,2020,1920,CT;2027-03-15,MNH,2015,2015,ET;2027-03-16,TUE,1930,1930,ET;2027-03-16,TUE,2000,2000,ET;2027-03-17,WED,1900,1900,ET;2027-03-17,WED,1900,1900,ET;2027-03-17,WED,1900,1900,ET;2027-03-17,WED,1930,1930,ET;2027-03-17,WED,2000,1900,CT;2027-03-17,WED,2330,1930,CRT;2027-03-18,THU,2030,1930,CT;2027-03-19,FRI,1930,1930,ET;2027-03-19,FRI,1930,1930,ET;2027-03-20,SAT,1900,1900,ET;2027-03-20,SAT,1900,1900,ET;2027-03-20,SAT,1930,1930,ET;2027-03-20,SAT,2000,1900,CT;2027-03-20,SAT,2030,1930,CT;2027-03-21,E,1300,1300,ET;2027-03-21,E,1300,1300,ET;2027-03-21,E,1300,1300,ET;2027-03-21,E,1300,1300,ET;2027-03-21,L,1625,1525,CT;2027-03-21,L,1625,1525,CT;2027-03-21,SNH,2020,1620,CRT;2027-03-21,SLT,2230,1930,PT;2027-03-22,MNH,2015,1915,CT;2027-03-23,TUE,1930,1930,ET;2027-03-23,TUE,2000,2000,ET;2027-03-24,WED,1830,1830,ET;2027-03-24,WED,1830,1830,ET;2027-03-24,WED,1930,1930,ET;2027-03-24,WED,2030,1930,CT;2027-03-24,WED,2200,1900,PT;2027-03-24,WED,2230,1930,PT;2027-03-26,FRI,2130,1930,MT;2027-03-26,FRI,2230,1930,PT;2027-03-27,SAT,1830,1830,ET;2027-03-27,SAT,1900,1900,ET;2027-03-27,SAT,1900,1900,ET;2027-03-27,SAT,2000,2000,ET;2027-03-27,SAT,2200,1900,PT;2027-03-28,E,1300,1300,ET;2027-03-28,E,1300,1300,ET;2027-03-28,E,1300,1200,CT;2027-03-28,L,1605,1505,CT;2027-03-28,L,1605,1505,CT;2027-03-28,L,1625,1625,ET;2027-03-28,L,1625,1625,ET;2027-03-28,SNH,2020,1720,PT;2027-03-29,MNH,2015,1915,CT;2027-03-30,TUE,1930,1930,ET;2027-03-30,TUE,1930,1930,ET;2027-03-31,WED,1930,1930,ET;2027-03-31,WED,1930,1930,ET;2027-03-31,WED,1930,1930,ET;2027-03-31,WED,1930,1930,ET;2027-03-31,WED,2030,1930,CT;2027-03-31,WED,2330,1930,CRT;2027-04-02,FRI,1930,1930,ET;2027-04-02,FRI,2030,1930,CT;2027-04-03,SAT,1830,1830,ET;2027-04-03,SAT,1930,1930,ET;2027-04-03,SAT,2000,2000,ET;2027-04-03,SAT,2130,1830,PT;2027-04-03,SAT,2230,1930,PT;2027-04-04,E,1300,1300,ET;2027-04-04,E,1300,1300,ET;2027-04-04,L,1605,1205,CRT;2027-04-04,L,1625,1425,MT;2027-04-04,L,1625,1625,ET;2027-04-04,SNH,2020,2020,ET;2027-04-05,MNH,2015,1915,CT;2027-04-06,TUE,1930,1930,ET;2027-04-06,TUE,1930,1930,ET;2027-04-06,TUE,1930,1930,ET;2027-04-06,TUE,2230,1930,PT;2027-04-07,WED,1930,1930,ET;2027-04-07,WED,1930,1930,ET;2027-04-07,WED,1930,1930,ET;2027-04-07,WED,2000,1900,CT;2027-04-07,WED,2000,1900,CT;2027-04-07,WED,2100,1900,MT;2027-04-09,FRI,1930,1930,ET;2027-04-09,FRI,2030,1930,CT;2027-04-10,SAT,1930,1930,ET;2027-04-10,SAT,2000,1900,CT;2027-04-10,SAT,2100,2000,CT;2027-04-10,SAT,2300,1900,CRT;2027-04-11,E,1300,1300,ET;2027-04-11,E,1300,1300,ET;2027-04-11,E,1300,1200,CT;2027-04-11,E,1300,1300,ET;2027-04-11,L,1605,1305,PT;2027-04-11,L,1625,1625,ET;2027-04-11,SNH,2020,1620,CRT;2027-04-12,MNH,2015,2015,ET;2027-04-13,TUE,2000,2000,ET;2027-04-13,TUE,2100,2000,CT;2027-04-13,TUE,2230,1930,PT;2027-04-14,WED,1930,1930,ET;2027-04-14,WED,2200,1900,PT;2027-04-14,WED,2230,1930,PT;2027-04-14,WED,2330,1930,CRT;2027-04-15,THU,1930,1930,ET;2027-04-16,FRI,1930,1930,ET;2027-04-16,FRI,1930,1930,ET;2027-04-17,SAT,1900,1900,ET;2027-04-17,SAT,2000,1900,CT;2027-04-17,SAT,2000,1900,CT;2027-04-17,SAT,2200,1900,PT;2027-04-18,E,1300,1300,ET;2027-04-18,E,1300,1300,ET;2027-04-18,L,1605,1405,MT;2027-04-18,L,1605,1305,PT;2027-04-18,L,1625,1525,CT;2027-04-18,SNH,2020,2020,ET;2027-04-18,SLT,2230,1930,PT;2027-04-19,MNH,2015,2015,ET;2027-04-20,TUE,2000,2000,ET;2027-04-20,TUE,2030,1930,CT;2027-04-21,WED,1900,1900,ET;2027-04-21,WED,1930,1930,ET;2027-04-21,WED,2130,1930,MT;2027-04-21,WED,2230,1930,PT;2027-04-23,FRI,1930,1930,ET;2027-04-23,FRI,1930,1930,ET;2027-04-23,FRI,2030,1930,CT;2027-04-24,SAT,1900,1900,ET;2027-04-24,SAT,1900,1900,ET;2027-04-24,SAT,2000,2000,ET;2027-04-24,SAT,2000,1900,CT;2027-04-24,SAT,2300,2000,PT;2027-04-25,E,1300,1300,ET;2027-04-25,E,1300,1300,ET;2027-04-25,L,1605,1605,ET;2027-04-25,L,1625,1625,ET;2027-04-25,SNH,2020,2020,ET;2027-04-26,MNH,2015,1715,PT;2027-04-27,TUE,1930,1930,ET;2027-04-27,TUE,1930,1930,ET;2027-04-27,TUE,2030,1930,CT;2027-04-27,TUE,2030,1930,CT;2027-04-27,TUE,2230,1930,PT;2027-04-27,TUE,2330,1930,CRT;2027-04-28,WED,1930,1930,ET;2027-04-28,WED,1930,1930,ET;2027-04-28,WED,2030,1930,CT;2027-04-28,WED,2030,1930,CT;2027-04-28,WED,2330,1930,CRT;2027-04-30,FRI,1930,1930,ET;2027-04-30,FRI,2330,1930,CRT;2027-05-01,SAT,1930,1930,ET;2027-05-01,SAT,1930,1930,ET;2027-05-01,SAT,2000,1900,CT;2027-05-01,SAT,2230,1930,PT;2027-05-02,E,1300,1300,ET;2027-05-02,E,1300,1200,CT;2027-05-02,L,1605,1505,CT;2027-05-02,L,1625,1625,ET;2027-05-02,L,1625,1625,ET;2027-05-02,SNH,2020,2020,ET;2027-05-02,SLT,2230,1830,CRT;2027-05-03,MNH,2015,2015,ET;2027-05-04,TUE,1930,1830,CT;2027-05-04,TUE,1930,1930,ET;2027-05-04,TUE,2230,1930,PT;2027-05-05,WED,1930,1930,ET;2027-05-05,WED,1930,1930,ET;2027-05-05,WED,2000,1900,CT;2027-05-05,WED,2230,1930,PT;2027-05-07,FRI,1930,1930,ET;2027-05-07,FRI,1930,1930,ET;2027-05-08,SAT,2000,1900,CT;2027-05-08,SAT,2000,2000,ET;2027-05-08,SAT,2000,1900,CT;2027-05-08,SAT,2000,1900,CT;2027-05-08,SAT,2200,1900,PT;2027-05-09,E,1300,1300,ET;2027-05-09,E,1300,1300,ET;2027-05-09,E,1300,1200,CT;2027-05-09,L,1625,1225,CRT;2027-05-09,L,1625,1225,CRT;2027-05-09,SNH,2020,2020,ET;2027-05-10,MNH,2015,2015,ET;2027-05-11,TUE,2000,2000,ET;2027-05-11,TUE,2030,1930,CT;2027-05-11,TUE,2230,1930,PT;2027-05-12,WED,1930,1930,ET;2027-05-12,WED,1930,1930,ET;2027-05-12,WED,1930,1930,ET;2027-05-12,WED,2030,1930,CT;2027-05-12,WED,2130,1930,MT;2027-05-13,THU,2230,1930,PT;2027-05-14,FRI,1930,1930,ET;2027-05-14,FRI,1930,1930,ET;2027-05-15,SAT,1900,1900,ET;2027-05-15,SAT,1930,1930,ET;2027-05-15,SAT,1930,1930,ET;2027-05-15,SAT,2200,1900,PT;2027-05-16,E,1300,1300,ET;2027-05-16,E,1300,1300,ET;2027-05-16,L,1605,1405,MT;2027-05-16,L,1605,1305,PT;2027-05-16,L,1625,1625,ET;2027-05-16,SNH,2020,1920,CT;2027-05-17,MNH,2015,2015,ET;2027-05-17,MNC,2215,1815,CRT;2027-05-18,TUE,1930,1830,CT;2027-05-18,TUE,1930,1930,ET;2027-05-18,TUE,2330,1930,CRT;2027-05-19,WED,1930,1930,ET;2027-05-19,WED,2030,1930,CT;2027-05-19,WED,2230,1930,PT;2027-05-19,WED,2230,1930,PT;2027-05-20,THU,1930,1930,ET;2027-05-21,FRI,1930,1930,ET;2027-05-21,FRI,2330,1930,CRT;2027-05-22,SAT,1830,1830,ET;2027-05-22,SAT,1930,1830,CT;2027-05-22,SAT,2030,1930,CT;2027-05-22,SAT,2100,2000,CT;2027-05-22,SAT,2230,1930,PT;2027-05-23,E,1300,1300,ET;2027-05-23,E,1300,1300,ET;2027-05-23,L,1605,1605,ET;2027-05-23,L,1625,1625,ET;2027-05-23,SNH,2020,2020,ET;2027-05-24,MNH,2015,2015,ET;2027-05-24,MNC,2215,1915,PT;2027-05-25,TUE,2030,1930,CT;2027-05-25,TUE,2100,2000,CT;2027-05-26,WED,1900,1900,ET;2027-05-26,WED,1930,1930,ET;2027-05-26,WED,1930,1930,ET;2027-05-26,WED,2230,1930,PT;2027-05-28,FRI,1930,1930,ET;2027-05-28,FRI,2030,1930,CT;2027-05-29,SAT,1830,1830,ET;2027-05-29,SAT,1900,1900,ET;2027-05-29,SAT,1930,1930,ET;2027-05-29,SAT,2230,1930,PT;2027-05-30,E,1300,1200,CT;2027-05-30,E,1300,1300,ET;2027-05-30,L,1605,1305,PT;2027-05-30,L,1625,1625,ET;2027-05-30,L,1625,1625,ET;2027-05-30,L,1625,1625,ET;2027-05-30,SNH,2020,2020,ET;2027-05-31,MNH,2015,1915,CT;2027-06-01,TUE,1930,1930,ET;2027-06-01,TUE,2030,1930,CT;2027-06-01,TUE,2030,1930,CT;2027-06-01,TUE,2330,1930,CRT;2027-06-02,WED,1900,1900,ET;2027-06-02,WED,1900,1900,ET;2027-06-02,WED,1930,1930,ET;2027-06-02,WED,1930,1930,ET;2027-06-02,WED,2100,1900,MT;2027-06-04,FRI,1930,1930,ET;2027-06-04,FRI,1930,1930,ET;2027-06-04,FRI,2330,1930,CRT;2027-06-05,SAT,1900,1900,ET;2027-06-05,SAT,1900,1900,ET;2027-06-05,SAT,2100,2000,CT;2027-06-05,SAT,2200,1900,PT;2027-06-06,E,1300,1300,ET;2027-06-06,E,1300,1300,ET;2027-06-06,E,1300,1300,ET;2027-06-06,L,1625,1325,PT;2027-06-06,L,1625,1525,CT;2027-06-06,SNH,2020,1720,PT;2027-06-07,MNH,2015,1915,CT;2027-06-08,TUE,1900,1900,ET;2027-06-08,TUE,1930,1930,ET;2027-06-08,TUE,2230,1930,PT;2027-06-09,WED,1830,1830,ET;2027-06-09,WED,1830,1830,ET;2027-06-09,WED,1930,1930,ET;2027-06-09,WED,1930,1930,ET;2027-06-09,WED,1930,1930,ET;2027-06-09,WED,2230,1930,PT;2027-06-10,THU,2000,1900,CT;2027-06-11,FRI,1900,1900,ET;2027-06-11,FRI,2130,1930,MT;2027-06-12,SAT,1830,1830,ET;2027-06-12,SAT,1900,1900,ET;2027-06-12,SAT,1930,1930,ET;2027-06-12,SAT,2000,1900,CT;2027-06-13,E,1300,1300,ET;2027-06-13,E,1300,1300,ET;2027-06-13,E,1300,1200,CT;2027-06-13,L,1605,1505,CT;2027-06-13,L,1625,1525,CT;2027-06-13,SNH,2020,2020,ET;2027-06-13,SLT,2230,1930,PT;2027-06-14,MNH,2015,1715,PT;2027-06-15,TUE,1930,1930,ET;2027-06-15,TUE,1930,1930,ET;2027-06-15,TUE,1930,1930,ET;2027-06-15,TUE,1930,1930,ET;2027-06-15,TUE,2230,1930,PT;2027-06-16,WED,1930,1930,ET;2027-06-16,WED,1930,1930,ET;2027-06-16,WED,1930,1930,ET;2027-06-16,WED,1930,1930,ET;2027-06-16,WED,2030,1930,CT;2027-06-16,WED,2330,1930,CRT;2027-06-18,FRI,1930,1930,ET;2027-06-18,FRI,2230,1930,PT;2027-06-19,SAT,1900,1900,ET;2027-06-19,SAT,1930,1830,CT;2027-06-19,SAT,2130,1930,MT;2027-06-19,SAT,2200,1900,PT;2027-06-20,E,1300,1300,ET;2027-06-20,E,1300,1300,ET;2027-06-20,E,1300,1300,ET;2027-06-20,L,1605,1605,ET;2027-06-20,L,1625,1625,ET;2027-06-20,SNH,2020,1920,CT;2027-06-20,SLT,2230,1830,CRT;2027-06-21,MNH,2015,1715,PT;2027-06-22,TUE,1930,1830,CT;2027-06-22,TUE,2230,1930,PT;2027-06-23,WED,1900,1900,ET;2027-06-23,WED,1900,1900,ET;2027-06-23,WED,1930,1930,ET;2027-06-23,WED,2030,1930,CT;2027-06-23,WED,2030,1930,CT;2027-06-23,WED,2030,1930,CT;2027-06-25,FRI,1930,1930,ET;2027-06-25,FRI,2230,1930,PT;2027-06-26,SAT,1900,1900,ET;2027-06-26,SAT,2030,1930,CT;2027-06-26,SAT,2200,1900,PT;2027-06-26,SAT,2230,1930,PT;2027-06-27,E,1300,1300,ET;2027-06-27,E,1300,1200,CT;2027-06-27,E,1300,1300,ET;2027-06-27,E,1300,1300,ET;2027-06-27,L,1605,1305,PT;2027-06-27,L,1625,1525,CT;2027-06-27,SNH,2020,2020,ET;2027-06-28,MNH,2015,2015,ET;2027-06-29,TUE,2230,1930,PT;2027-06-30,WED,1900,1900,ET;2027-06-30,WED,1900,1900,ET;2027-06-30,WED,1930,1930,ET;2027-06-30,WED,1930,1930,ET;2027-06-30,WED,1930,1930,ET;2027-06-30,WED,2330,1930,CRT;2027-07-02,FRI,1930,1930,ET;2027-07-02,FRI,2230,1930,PT;2027-07-02,FRI,2230,1930,PT;2027-07-03,SAT,1900,1900,ET;2027-07-03,SAT,1900,1900,ET;2027-07-03,SAT,1900,1900,ET;2027-07-03,SAT,1930,1930,ET;2027-07-04,E,1300,1300,ET;2027-07-04,E,1300,1200,CT;2027-07-04,L,1625,1425,MT;2027-07-04,L,1625,1325,PT;2027-07-04,SNH,2020,2020,ET;2027-07-04,HOL,2300,1900,CRT;2027-07-05,MNH,2015,2015,ET;2027-07-06,TUE,1930,1930,ET;2027-07-06,TUE,2030,1930,CT;2027-07-07,WED,1930,1930,ET;2027-07-07,WED,1930,1930,ET;2027-07-07,WED,1930,1930,ET;2027-07-08,THU,1930,1930,ET;2027-07-09,FRI,1930,1930,ET;2027-07-09,FRI,2000,1900,CT;2027-07-10,SAT,1930,1930,ET;2027-07-10,SAT,2000,2000,ET;2027-07-10,SAT,2000,1900,CT;2027-07-10,SAT,2000,1900,CT;2027-07-10,SAT,2130,1830,PT;2027-07-11,E,1300,1300,ET;2027-07-11,E,1300,1200,CT;2027-07-11,L,1625,1625,ET;2027-07-11,L,1625,1225,CRT;2027-07-11,SNH,2020,2020,ET;2027-07-12,MNH,2015,2015,ET;2027-07-12,MNC,2215,1915,PT;2027-07-13,TUE,1930,1930,ET;2027-07-13,TUE,2000,2000,ET;2027-07-13,TUE,2030,1930,CT;2027-07-13,TUE,2230,1930,PT;2027-07-14,WED,1930,1930,ET;2027-07-14,WED,2030,1930,CT;2027-07-14,WED,2230,1930,PT;2027-07-16,FRI,1930,1930,ET;2027-07-16,FRI,2330,1930,CRT;2027-07-17,SAT,1900,1900,ET;2027-07-17,SAT,1900,1900,ET;2027-07-17,SAT,2100,1900,MT;2027-07-17,SAT,2300,2000,PT;2027-07-18,E,1300,1200,CT;2027-07-18,E,1300,1300,ET;2027-07-18,L,1605,1605,ET;2027-07-18,L,1605,1605,ET;2027-07-18,L,1625,1625,ET;2027-07-18,L,1625,1625,ET;2027-07-18,SNH,2020,1920,CT;2027-07-19,MNH,2015,2015,ET;2027-07-20,TUE,1930,1930,ET;2027-07-20,TUE,1930,1930,ET;2027-07-20,TUE,2030,1930,CT;2027-07-20,TUE,2330,1930,CRT;2027-07-21,WED,1930,1930,ET;2027-07-21,WED,2030,1930,CT;2027-07-21,WED,2030,1930,CT;2027-07-21,WED,2200,1900,PT;2027-07-21,WED,2230,1930,PT;2027-07-23,FRI,1930,1930,ET;2027-07-23,FRI,2030,1930,CT;2027-07-23,FRI,2330,1930,CRT;2027-07-24,SAT,1900,1900,ET;2027-07-24,SAT,1900,1900,ET;2027-07-24,SAT,2000,1900,CT;2027-07-24,SAT,2000,2000,ET;2027-07-24,SAT,2100,2000,CT;2027-07-24,SAT,2200,1900,PT;2027-07-25,E,1300,1300,ET;2027-07-25,E,1300,1300,ET;2027-07-25,E,1300,1200,CT;2027-07-25,L,1625,1225,CRT;2027-07-25,L,1625,1325,PT;2027-07-25,SNH,2020,2020,ET;2027-07-26,MNH,2015,1915,CT;2027-07-27,TUE,1930,1930,ET;2027-07-27,TUE,2130,1930,MT;2027-07-27,TUE,2230,1930,PT;2027-07-28,WED,1900,1900,ET;2027-07-28,WED,1900,1900,ET;2027-07-28,WED,1930,1930,ET;2027-07-28,WED,1930,1930,ET;2027-07-28,WED,2030,1930,CT;2027-07-28,WED,2330,1930,CRT;2027-07-30,FRI,2030,1930,CT;2027-07-30,FRI,2200,1900,PT;2027-07-31,SAT,1900,1900,ET;2027-07-31,SAT,1900,1900,ET;2027-07-31,SAT,1930,1930,ET;2027-07-31,SAT,2200,1900,PT;2027-07-31,SAT,2230,1930,PT;2027-08-01,E,1300,1300,ET;2027-08-01,E,1300,1300,ET;2027-08-01,E,1300,1200,CT;2027-08-01,L,1605,1605,ET;2027-08-01,L,1605,1505,CT;2027-08-01,L,1625,1625,ET;2027-08-01,SNH,2020,1920,CT;2027-08-01,SLT,2230,2030,MT;2027-08-02,MNH,2015,2015,ET;2027-08-03,TUE,1930,1930,ET;2027-08-03,TUE,1930,1930,ET;2027-08-03,TUE,2330,1930,CRT;2027-08-04,WED,1930,1930,ET;2027-08-04,WED,1930,1930,ET;2027-08-04,WED,1930,1930,ET;2027-08-04,WED,2030,1930,CT;2027-08-04,WED,2030,1930,CT;2027-08-04,WED,2200,1900,PT;2027-08-05,THU,1930,1930,ET;2027-08-06,FRI,2000,1900,CT;2027-08-06,FRI,2200,1900,PT;2027-08-07,SAT,1900,1900,ET;2027-08-07,SAT,1900,1900,ET;2027-08-07,SAT,1930,1930,ET;2027-08-07,SAT,2030,1930,CT;2027-08-07,SAT,2200,1900,PT;2027-08-07,SAT,2300,2000,PT;2027-08-08,E,1300,1300,ET;2027-08-08,E,1300,1200,CT;2027-08-08,E,1300,1200,CT;2027-08-08,L,1625,1625,ET;2027-08-08,L,1625,1225,CRT;2027-08-08,SNH,2020,2020,ET;2027-08-08,SLT,2230,1930,PT;2027-08-09,MNH,2015,2015,ET;2027-08-10,TUE,2030,1930,CT;2027-08-10,TUE,2030,1930,CT;2027-08-10,TUE,2130,1930,MT;2027-08-10,TUE,2230,1930,PT;2027-08-11,WED,1930,1930,ET;2027-08-11,WED,1930,1930,ET;2027-08-11,WED,1930,1930,ET;2027-08-11,WED,2000,1900,CT;2027-08-11,WED,2230,1930,PT;2027-08-11,WED,2230,1930,PT;2027-08-13,FRI,1900,1900,ET;2027-08-13,FRI,2130,1930,MT;2027-08-14,SAT,1830,1830,ET;2027-08-14,SAT,1930,1930,ET;2027-08-14,SAT,2000,1900,CT;2027-08-14,SAT,2000,1900,CT;2027-08-14,SAT,2300,1900,CRT;2027-08-15,E,1300,1300,ET;2027-08-15,E,1300,1200,CT;2027-08-15,E,1300,1200,CT;2027-08-15,E,1300,1300,ET;2027-08-15,E,1300,1300,ET;2027-08-15,L,1605,1305,PT;2027-08-15,L,1625,1625,ET;2027-08-15,L,1625,1625,ET;2027-08-15,SNH,2020,1620,CRT";
const RESULTS: Result[] = [];
const STANDINGS: StRow[] = [
  {id:"atl",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:1},
  {id:"bal",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:1},
  {id:"buf",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:1},
  {id:"car",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:2},
  {id:"chi",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:1},
  {id:"cin",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:2},
  {id:"cle",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:3},
  {id:"dal",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:1},
  {id:"den",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:1},
  {id:"det",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:2},
  {id:"hou",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:1},
  {id:"ind",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:2},
  {id:"jax",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:3},
  {id:"la",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:1},
  {id:"lv",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:2},
  {id:"mia",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:2},
  {id:"mil",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:3},
  {id:"min",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:4},
  {id:"ne",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:3},
  {id:"no",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:3},
  {id:"ny-ahc",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:4},
  {id:"ny-nhc",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:2},
  {id:"phi",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:3},
  {id:"pit",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:4},
  {id:"sd",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:3},
  {id:"sea",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:2},
  {id:"sel",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:4},
  {id:"sj",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:3},
  {id:"sum",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:4},
  {id:"tb",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:4},
  {id:"ten",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:4},
  {id:"was",w:0,l:0,pf:0,pa:0,home:"0-0",away:"0-0",dv:"0-0",cf:"0-0",otr:"0-0",strk:"",rk:4},
];
const MORAINE_LOG: { [key: string]: MLog } = {};
// ---- END CANON DATA ----

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAYNAME = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
// ET kickoff -> epoch ms. 2027 DST starts Sun Mar 14 (2 AM); the season ends before it ends.
function kickMs(date: string, hhmm: string): number {
  const off = date < "2027-03-14" ? "-05:00" : "-04:00";
  return Date.parse(`${date}T${hhmm.slice(0, 2)}:${hhmm.slice(2)}:00${off}`);
}
const SCHEDULE: SGame[] = (() => {
  const ks = KICK_RAW.split(";");
  return SCHED_RAW.split(";").map((s, i) => {
    const p = s.split(",");
    const k = (ks[i] || "").split(",");
    return { w: Number(p[0]), h: p[1], a: p[2], date: k[0], slot: k[1], et: k[2], lt: k[3], z: k[4], ms: kickMs(k[0], k[2]) };
  });
})();
let THRU = SIMMED.length > 0 ? Math.max(...SIMMED) : 0;
let LIVE_W = RESULTS.length > 0 ? Math.max(...RESULTS.map((r) => r.w)) : 1;

// ---- THE LOCKED SEASON ----
// static/season.txt holds every 2027 final, packed (gzip, base64). It is secret: settle() lets a final, a division
// place, a seed, a playoff game or a champion onto the page only once its game is over on this device's clock.
// RESULTS, SIMMED and STANDINGS above stay as they are in this file; the page fills them in here. The native apps and
// the alerts read the same season.txt. To change a result: harrow/results-2027 in the project folder has the scripts.
type PackRow = [number, number, number[], number[], number, number, number];
type PackPo = { w: number; rd: string; conf: Conf | ""; hi: number; lo: number; h: string; a: string; date: string; slot: string; et: string; lt: string; z: string; vis: number; r: PackRow };
type Pack = {
  v: number;
  len: number;
  ids: string[];
  g: [number, string, string, ...PackRow][];
  rk: [number, string][];
  seeds: { at: number; AHC: string[]; NHC: string[] };
  po: PackPo[];
};
let PACK: Pack | null = null;
let SEEDS: { AHC: string[]; NHC: string[] } | null = null;
let PO: { w: number; rd: string; conf: Conf | ""; hi: number; lo: number; g: SGame }[] = [];
let CHAMP: { AHC?: string; NHC?: string; all?: string } = {};
const REG_GAMES = SCHEDULE.length;
const FIRST_STANDINGS = STANDINGS.slice();
const PASTED = RESULTS.slice();
const PO_NAME: { [w: number]: string } = { 25: "Wild Card", 26: "Divisional round", 27: "Conference championships", 28: "Giga Bowl XLVI" };
const PO_TAG: { [w: number]: string } = { 25: "WC", 26: "DIV", 27: "CC", 28: "GB" };
function wkName(w: number): string {
  return PO_NAME[w] || `Week ${w}`;
}
function wkTag(w: number): string {
  return PO_TAG[w] || `W${w}`;
}
function lastWeek(): number {
  return Math.max(24, ...PO.map((p) => p.w));
}
function toResult(w: number, h: string, a: string, r: PackRow): Result {
  return { w, h, a, hs: r[0], as: r[1], hq: r[2], aq: r[3], hot: r[4], aot: r[5], ot: r[6] };
}
// puts on the page what is over at `now`; returns the next moment something changes
function settle(now: number): number {
  let next = Infinity;
  const wait = (t: number): boolean => {
    if (now >= t) return true;
    if (t < next) next = t;
    return false;
  };
  for (const g of SCHEDULE) wait(g.ms);
  if (!PACK) return next;
  const pack = PACK;
  const len = pack.len * 60000;
  const locked = new Map(pack.g.map((x) => [`${x[0]}-${x[1]}-${x[2]}`, x.slice(3) as unknown as PackRow]));
  const pasted = new Map(PASTED.map((x) => [`${x.w}-${x.h}-${x.a}`, x]));
  const over: { t: number; r: Result }[] = [];
  SCHEDULE.length = REG_GAMES;
  for (const g of SCHEDULE) {
    const key = `${g.w}-${g.h}-${g.a}`;
    const own = pasted.get(key);
    const row = locked.get(key);
    if (own) over.push({ t: g.ms, r: own });
    else if (row && wait(g.ms + len)) over.push({ t: g.ms, r: toResult(g.w, g.h, g.a, row) });
  }
  SEEDS = wait(pack.seeds.at) ? { AHC: pack.seeds.AHC, NHC: pack.seeds.NHC } : null;
  PO = [];
  CHAMP = {};
  for (const x of pack.po) {
    if (!wait(x.vis)) continue;
    const g: SGame = { w: x.w, h: x.h, a: x.a, date: x.date, slot: x.slot, et: x.et, lt: x.lt, z: x.z, ms: kickMs(x.date, x.et) };
    SCHEDULE.push(g);
    PO.push({ w: x.w, rd: x.rd, conf: x.conf, hi: x.hi, lo: x.lo, g });
    wait(g.ms);
    if (!wait(g.ms + len)) continue;
    over.push({ t: g.ms, r: toResult(x.w, x.h, x.a, x.r) });
    const won = x.r[0] > x.r[1] ? x.h : x.a;
    if (x.rd === "gb") CHAMP.all = won;
    else if (x.rd === "cc" && x.conf) CHAMP[x.conf] = won;
  }
  over.sort((x, y) => x.t - y.t);
  RESULTS.length = 0;
  for (const x of over) RESULTS.push(x.r);
  const count = (list: { w: number }[], w: number): number => list.filter((g) => g.w === w).length;
  SIMMED.length = 0;
  for (let w = 1; w <= lastWeek(); w++) if (count(SCHEDULE, w) > 0 && count(SCHEDULE, w) === count(RESULTS, w)) SIMMED.push(w);
  THRU = SIMMED.length > 0 ? Math.max(...SIMMED) : 0;
  LIVE_W = RESULTS.length > 0 ? Math.max(...RESULTS.map((r) => r.w)) : 1;
  const place = pack.rk.filter((x) => now >= x[0]).pop();
  STANDINGS.length = 0;
  for (const s of FIRST_STANDINGS) STANDINGS.push(tableRow(s, place ? Number(place[1][pack.ids.indexOf(s.id)]) : s.rk));
  REC = buildRecords();
  return next;
}
// one club's line in the table, from the regular-season finals on the page
function tableRow(s: StRow, rk: number): StRow {
  const me = TEAM_BY_ID[s.id];
  const row: StRow = { ...s, w: 0, l: 0, pf: 0, pa: 0, strk: "", rk };
  const split: { [k: string]: [number, number] } = { home: [0, 0], away: [0, 0], dv: [0, 0], cf: [0, 0], otr: [0, 0] };
  for (const r of RESULTS) {
    if (r.w > 24 || (r.h !== s.id && r.a !== s.id)) continue;
    const home = r.h === s.id;
    const mine = home ? r.hs : r.as;
    const theirs = home ? r.as : r.hs;
    const opp = TEAM_BY_ID[home ? r.a : r.h];
    const won = mine > theirs;
    row.pf += mine;
    row.pa += theirs;
    if (won) row.w += 1;
    else row.l += 1;
    const i = won ? 0 : 1;
    split[home ? "home" : "away"][i] += 1;
    if (opp.conf === me.conf) split.cf[i] += 1;
    if (opp.conf === me.conf && opp.div === me.div) split.dv[i] += 1;
    if (r.ot > 0) split.otr[i] += 1;
    const c = won ? "W" : "L";
    row.strk = row.strk.startsWith(c) ? `${c}${Number(row.strk.slice(1)) + 1}` : `${c}1`;
  }
  const show = (x: [number, number]): string => `${x[0]}-${x[1]}`;
  return { ...row, home: show(split.home), away: show(split.away), dv: show(split.dv), cf: show(split.cf), otr: show(split.otr) };
}
async function loadPack(): Promise<boolean> {
  try {
    const res = await fetch("./static/season.txt", { cache: "no-cache" });
    if (!res.ok) return false;
    const raw = Uint8Array.from(atob((await res.text()).trim()), (c) => c.charCodeAt(0));
    const pack = JSON.parse(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip"))).text()) as Pack;
    if (pack.v !== 1 || pack.g.length !== REG_GAMES || pack.ids.length !== TEAMS.length) return false;
    PACK = pack;
    return true;
  } catch (e) {
    return false; // offline before the first visit, or an old browser: the page stays as it is
  }
}
// what a club's page says when it has no next game
function doneLine(id: string): string {
  if (!SEEDS) return "Regular season complete";
  if (CHAMP.all === id) return "Giga Bowl champions";
  if (SEEDS.AHC.indexOf(id) < 0 && SEEDS.NHC.indexOf(id) < 0) return "Season complete";
  const lost = RESULTS.some((r) => r.w > 24 && ((r.h === id && r.hs < r.as) || (r.a === id && r.as < r.hs)));
  return lost ? "Season complete" : "Next playoff game to be set";
}
function ymd(date: string): Date {
  const p = date.split("-");
  return new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2])));
}
function gDay(g: SGame): string {
  return DOW[ymd(g.date).getUTCDay()];
}
function gDate(g: SGame): string {
  const d = ymd(g.date);
  return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
function gLong(g: SGame): string {
  const d = ymd(g.date);
  return `${DAYNAME[d.getUTCDay()]}, ${MONTH[d.getUTCMonth()]} ${d.getUTCDate()}, 2027`;
}
function fmt12(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2));
  return `${h % 12 || 12}:${hhmm.slice(2)} ${h < 12 ? "AM" : "PM"}`;
}
// Summitbrook runs on Cordilleran Time (CRT), ET-4 all season
function sbTime(g: SGame): string {
  const h = (Number(g.et.slice(0, 2)) + 20) % 24;
  return fmt12(`${h < 10 ? "0" : ""}${h}${g.et.slice(2)}`);
}
function kickText(g: SGame): string {
  return g.z === "ET" ? `${fmt12(g.et)} ET` : `${fmt12(g.et)} ET · ${fmt12(g.lt)} ${g.z}`;
}
const SLOT_BADGE: { [s: string]: { label: string; c: string } } = {
  SNH: { label: "Sunday Night Harrow", c: HOT },
  MNH: { label: "Monday Night", c: AMB },
  MNC: { label: "Monday Nightcap", c: AMB },
  SLT: { label: "Summit Late", c: CY },
  HOL: { label: "Fireworks Night", c: GRN },
};

type PoRound = { id: string; name: string; dates: string; games: string; note: string };
const PLAYOFF_ROUNDS: PoRound[] = [
  { id: "wc", name: "Wild Card", dates: "Sat, Aug 21 – Mon, Aug 23", games: "6 games", note: "2 vs 7, 3 vs 6, 4 vs 5. The higher seed hosts." },
  { id: "div", name: "Divisional", dates: "Sat, Aug 28 – Sun, Aug 29", games: "4 games", note: "Reseeded. The No. 1 seed hosts the lowest seed still alive." },
  { id: "cc", name: "Conference Championships", dates: "Sun, Sep 5", games: "2 games", note: "One game in each conference. The higher seed hosts." },
  { id: "gb", name: "Giga Bowl XLVI", dates: "Sat, Sep 11, 2027", games: "Prime time", note: "Saturday, September 11, 2027, in prime time. Kickoff TBD. Venue TBD. The winner receives the Kowalczyk Trophy." },
];
const WC_PAIRS: { hi: number; lo: number }[] = [
  { hi: 2, lo: 7 },
  { hi: 3, lo: 6 },
  { hi: 4, lo: 5 },
];
const LEAGUE_TIMELINE: { y: string; t: string }[] = [
  { y: "Before", t: "The Tehnawari play rezgrid for centuries, with no pads. It is the game that becomes harrow." },
  { y: "1890", t: "Edward “Ed” Kowalczyk is born in Ambridge, Pennsylvania." },
  { y: "1909–11", t: "Plays guard at Pitt." },
  { y: "1912–32", t: "Coaches high school football in western Pennsylvania." },
  { y: "Late 1920s", t: "Learns the game from Tehnawari players and writes down the pro rules in his basement." },
  { y: "1930", t: "The first organized games under the written rules are played around Pittsburgh." },
  { y: "1935", t: "Major League Harrow is founded, with Ed Kowalczyk as commissioner. The first season is 1935." },
  { y: "1951", t: "Ed Kowalczyk dies of a heart attack in office, at 61." },
  { y: "1952", t: "The Kowalczyk Trophy is awarded for the first time, to the league champion." },
  { y: "1982", t: "The championship game becomes the Giga Bowl. Giga Bowl I is played in 1982, fifteen years after Super Bowl I in 1967." },
  { y: "2027", t: "The 93rd season. The title game is Giga Bowl XLVI, on Saturday, September 11." },
];

const DIV_TIEBREAK: string[] = [
  "Head-to-head. The better winning percentage in games between the clubs.",
  "Division record. The better winning percentage in games within the division.",
  "Common games. The better winning percentage against opponents played by each of the tied clubs.",
  "Conference record. The better winning percentage in conference games.",
  "Strength of victory. The combined winning percentage of the clubs a club has beaten.",
  "Strength of schedule. The combined winning percentage of every opponent.",
  "Combined conference rank in points scored and points allowed. Add the rank in the conference in points scored to the rank in the conference in points allowed. The lower sum is the higher club.",
  "Combined league rank in points scored and points allowed. The same sum, taken among all 32 clubs. The lower sum is the higher club.",
  "Net points in common games. Points scored minus points allowed against opponents played by each of the tied clubs.",
  "Net points in all games. Points scored minus points allowed.",
  "Net touchdowns in all games. Touchdowns scored minus touchdowns allowed.",
  "A coin toss.",
];
const WC_TIEBREAK: string[] = [
  "Head-to-head, only with a sweep of the games between the two clubs.",
  "Conference record.",
  "Common games, and only when the clubs have at least eight.",
  "Strength of victory.",
  "Strength of schedule.",
  "Combined conference rank in points scored and points allowed.",
  "Combined league rank in points scored and points allowed.",
  "Net points in conference games.",
  "Net points in all games.",
  "Net touchdowns in all games.",
  "A coin toss.",
];
const WC_GROUP_TIEBREAK: string[] = [
  "Division ties first. If two or more of the clubs are in the same division, apply the division procedure so that only the highest club from that division remains.",
  "Head-to-head, only with a sweep. One club has beaten each of the others, or one club has lost to each of the others.",
  "Conference record.",
  "Common games. The step is used only when the clubs have at least eight.",
  "Strength of victory.",
  "Strength of schedule.",
  "Combined conference rank in points scored and points allowed.",
  "Combined league rank in points scored and points allowed.",
  "Net points in conference games.",
  "Net points in all games.",
  "Net touchdowns in all games.",
  "A coin toss.",
];
// a Moraine log is filed under its game, "week-home-away"; a plain week number works in a one-game week
function moraineLog(g: { w: number; h: string; a: string }): MLog | undefined {
  const one = SCHEDULE.filter((s) => s.w === g.w && (s.h === "sum" || s.a === "sum")).length === 1;
  return MORAINE_LOG[`${g.w}-${g.h}-${g.a}`] || (one ? MORAINE_LOG[String(g.w)] : undefined);
}
function wkDate(w: number): string {
  const d = new Date(Date.UTC(2027, 2, 7 + 7 * (w - 1)));
  return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
// the Tue-Mon window a week actually uses, e.g. "Mar 10–15"
function wkRange(w: number): string {
  const ds = SCHEDULE.filter((g) => g.w === w).map((g) => g.date).sort();
  if (ds.length === 0) return wkDate(w);
  const a = ymd(ds[0]);
  const b = ymd(ds[ds.length - 1]);
  if (ds[0] === ds[ds.length - 1]) return `${MON[a.getUTCMonth()]} ${a.getUTCDate()}`;
  return a.getUTCMonth() === b.getUTCMonth() ? `${MON[a.getUTCMonth()]} ${a.getUTCDate()}–${b.getUTCDate()}` : `${MON[a.getUTCMonth()]} ${a.getUTCDate()}–${MON[b.getUTCMonth()]} ${b.getUTCDate()}`;
}
function byKick(x: SGame, y: SGame): number {
  return x.ms - y.ms;
}
const LEAGUE_FIRST: SGame = SCHEDULE.slice().sort(byKick)[0];
// a team's 24 weeks in order: a midweek game, a weekend game, or both; a bye week has none
function teamWeeks(id: string): { w: number; g: SGame | null }[] {
  const mine = teamGames(id);
  return Array.from({ length: 24 }, (_, i) => i + 1).flatMap((w) => {
    const gs = mine.filter((g) => g.w === w);
    return gs.length > 0 ? gs.map((g) => ({ w, g: g as SGame | null })) : [{ w, g: null }];
  }).concat(mine.filter((g) => g.w > 24).map((g) => ({ w: g.w, g })));
}
function moraineRows(): SkedRow[] {
  return teamWeeks("sum").map(({ w: wk, g }) => {
    if (!g) return { wk, date: wkDate(wk), opp: null, ha: "BYE" as const, g: null };
    return { wk, date: gDate(g), opp: g.h === "sum" ? g.a : g.h, ha: g.h === "sum" ? ("H" as const) : ("A" as const), g };
  });
}
const MORAINE_GAMES: SGame[] = teamGames("sum");
const M_OPENER: SGame = MORAINE_GAMES[0];
const M_HOME_OPENER: SGame = MORAINE_GAMES.find((g) => g.h === "sum") as SGame;
function teamGames(id: string): SGame[] {
  return SCHEDULE.filter((g) => g.h === id || g.a === id).slice().sort(byKick);
}
const HOME_CITIES = ["Summitbrook", "Aspenwood", "Summitcrest"];
function defaultFavIds(): string[] {
  return TEAMS.filter((t) => HOME_CITIES.indexOf(t.city) >= 0)
    .slice()
    .sort((a, b) => HOME_CITIES.indexOf(a.city) - HOME_CITIES.indexOf(b.city) || teamName(a).localeCompare(teamName(b)))
    .map((t) => t.id);
}
const MLH_FAV_KEY = "mlh-favs";
function readFavIds(): string[] | null {
  try {
    const raw = localStorage.getItem(MLH_FAV_KEY);
    if (raw == null) return null;
    const v = JSON.parse(raw) as unknown;
    if (!Array.isArray(v)) return null;
    return v.filter((id): id is string => typeof id === "string" && !!TEAM_BY_ID[id]);
  } catch (e) {
    return null;
  }
}
function resultFor(w: number, h: string, a: string): Result | undefined {
  return RESULTS.find((r) => r.w === w && r.h === h && r.a === a);
}
function otLabel(n: number): string {
  return n === 0 ? "" : n === 1 ? "OT" : `${n}OT`;
}
function daysTo(ms: number): number {
  return Math.max(0, Math.floor((ms - Date.now()) / 86400000));
}
function daysToKick(): number {
  return daysTo(LEAGUE_FIRST.ms);
}
function kickoffLine(): string {
  const d = daysToKick();
  const base = `Season kicks off ${gLong(LEAGUE_FIRST)}, ${fmt12(LEAGUE_FIRST.et)} ET`;
  if (d <= 0) return base;
  return `${base} — ${d} day${d === 1 ? "" : "s"} out`;
}
let REC: { [id: string]: Rec } = buildRecords();
function buildRecords(): { [id: string]: Rec } {
  const m: { [id: string]: Rec } = {};
  for (const s of STANDINGS) m[s.id] = { w: s.w, l: s.l, pf: s.pf, pa: s.pa, form: [], dv: s.dv, cf: s.cf, home: s.home, away: s.away, strk: s.strk, otr: s.otr, rk: s.rk };
  for (const r of RESULTS) {
    if (r.w > 24) continue;
    const hw = r.hs > r.as;
    if (m[r.h]) m[r.h].form.push(hw ? "W" : "L");
    if (m[r.a]) m[r.a].form.push(hw ? "L" : "W");
  }
  return m;
}

function pal(t: Team): Palette {
  return PALETTES[t.id];
}
function mono(t: Team): string {
  if (!t.nick) return "?";
  return t.nick
    .split(" ")
    .map((w) => w.charAt(0))
    .join("")
    .slice(0, 2);
}
function divTeams(conf: Conf, div: Div): Team[] {
  return TEAMS.filter((t) => t.conf === conf && t.div === div);
}
function tallyTotal(t: Tally): number {
  return t.td * 14 + t.xp * 2 + t.conv * 4 + t.fg * 6 + t.s4 * 4 + t.s2 * 2;
}
function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}
function digits(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 3);
}

const CSS = `
@keyframes mlh-sweep { from { transform: translateX(-130%) skewX(-18deg); } to { transform: translateX(260%) skewX(-18deg); } }
@keyframes mlh-pulse { 0%, 100% { opacity: 0.6; } 50% { opacity: 1; } }
@keyframes mlh-pop { 0% { transform: scale(1.18); filter: brightness(1.6); } 100% { transform: scale(1); filter: brightness(1); } }
@keyframes mlh-fade { from { opacity: 0; transform: translateY(14px); filter: blur(6px); } to { opacity: 1; transform: translateY(0); filter: blur(0); } }
@keyframes mlh-ticker { from { transform: translateX(0); } to { transform: translateX(-50%); } }
@keyframes mlh-blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
@keyframes mlh-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
@keyframes mlh-beam { 0%, 100% { opacity: 0.25; transform: rotate(var(--r)) scaleY(1); } 50% { opacity: 0.6; transform: rotate(calc(var(--r) + 6deg)) scaleY(1.08); } }
@keyframes mlh-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes mlh-orb { 0%, 100% { transform: translate3d(0, 0, 0) scale(1); } 50% { transform: translate3d(40px, -30px, 0) scale(1.12); } }
@keyframes mlh-breathe { 0%, 100% { opacity: 0.6; transform: scale(0.98); } 50% { opacity: 1; transform: scale(1.03); } }
.mlh * { box-sizing: border-box; }
.mlh button { font-family: inherit; }
.mlh select option, .mlh select optgroup { background: #1E1352; color: #F5F2FF; }
.mlh-fade { animation: mlh-fade 0.55s cubic-bezier(0.2, 0.8, 0.2, 1) both; }
.mlh-pop { display: inline-block; animation: mlh-pop 0.4s ease both; }
.mlh-sweep { position: absolute; top: 0; bottom: 0; left: 0; width: 34%; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.09), transparent); animation: mlh-sweep 7s ease-in-out infinite; pointer-events: none; }
.mlh-track { display: flex; width: max-content; animation: mlh-ticker 42s linear infinite; }
.mlh-shell { position: relative; z-index: 1; display: grid; grid-template-columns: 240px minmax(0, 1fr); gap: 20px; padding: 18px; align-items: start; }
.mlh-side { position: sticky; top: 18px; display: flex; flex-direction: column; gap: 4px; max-height: calc(100dvh - 36px); overflow: auto; }
.mlh-bottom { display: none; }
.mlh-prose p { margin: 0 0 12px; font-size: 15px; line-height: 1.55; font-weight: 600; color: rgba(232,224,255,0.88); }
.mlh-prose p:last-child { margin-bottom: 0; }
.mlh-prose ul { margin: 0; padding-left: 1.15rem; display: grid; gap: 8px; }
.mlh-prose li { font-size: 15px; line-height: 1.45; font-weight: 600; color: rgba(232,224,255,0.88); }
.mlh-jumps { display: flex; gap: 8px; flex-wrap: wrap; padding-bottom: 2px; }

.mlh-anchor { scroll-margin-top: 14px; }
.mlh-hero-grid { position: relative; display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 28px; align-items: center; }
.mlh-nav { display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px 10px; border-radius: 16px; border: 1px solid transparent; background: transparent; cursor: pointer; text-align: left; transition: background 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease, color 0.2s ease; }
.mlh-nav:hover { background: rgba(255,255,255,0.07); transform: translateX(3px); color: #fff; }
.mlh-gem { display: inline-flex; flex-shrink: 0; transition: transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1), filter 0.3s ease; filter: drop-shadow(0 6px 12px rgba(80,30,200,0.45)); }
.mlh-nav:hover .mlh-gem, .mlh-bnav:hover .mlh-gem { transform: translateY(-3px) scale(1.08); filter: drop-shadow(0 10px 18px rgba(139,92,246,0.65)); }
.mlh-bnav { flex: 1 1 44px; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 6px 2px; border: none; border-radius: 16px; background: transparent; cursor: pointer; transition: background 0.2s ease; }
.mlh-tile { transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.28s ease, filter 0.28s ease; cursor: pointer; }
.mlh-tile:hover { transform: translateY(-8px) scale(1.035); box-shadow: 0 22px 44px var(--glow), inset 0 1px 0 rgba(255,255,255,0.3) !important; filter: brightness(1.1) saturate(1.1); }
.mlh-tile:active { transform: translateY(-2px) scale(0.99); }
.mlh-btn { transition: transform 0.18s ease, filter 0.18s ease, box-shadow 0.18s ease, background 0.18s ease; cursor: pointer; }
.mlh-btn:hover:not(:disabled) { transform: translateY(-2px); filter: brightness(1.1); }
.mlh-btn:active:not(:disabled) { transform: translateY(1px) scale(0.97); }
.mlh-btn:disabled { cursor: not-allowed; opacity: 0.38; }
.mlh-row { transition: background 0.18s ease, transform 0.18s ease; }
.mlh-row:hover { background: rgba(255,255,255,0.08) !important; transform: translateX(3px); }
.mlh-card { transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.25s ease, box-shadow 0.25s ease; }
.mlh-card:hover { transform: translateY(-4px); border-color: rgba(255,255,255,0.3); box-shadow: 0 22px 50px rgba(139,92,246,0.28), inset 0 1px 0 rgba(255,255,255,0.2) !important; }
.mlh-zone { animation: mlh-pulse 3.2s ease-in-out infinite; }
.mlh-float { animation: mlh-float 4.5s ease-in-out infinite; }
.mlh-blink { animation: mlh-blink 1.4s ease-in-out infinite; }
.mlh-spin { animation: mlh-spin 14s linear infinite; transform-box: view-box; transform-origin: 200px 200px; }
.mlh-breathe { animation: mlh-breathe 5s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.mlh-orb { position: absolute; border-radius: 50%; filter: blur(70px); pointer-events: none; animation: mlh-orb 18s ease-in-out infinite; }
@media (max-width: 1100px) { .mlh-hero-grid { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 760px) {
  .mlh-shell { grid-template-columns: minmax(0, 1fr); padding: 10px 10px 0; gap: 12px; }
  .mlh-side { display: none; }
  .mlh-bottom { display: flex; flex-wrap: nowrap; overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none; justify-content: flex-start; }
  .mlh-bottom::-webkit-scrollbar { display: none; }
  .mlh-bnav { flex: 0 0 auto; min-width: 64px; }
}
@media (prefers-reduced-motion: reduce) {
  .mlh *, .mlh { animation: none !important; transition: none !important; }
}
`;

function CountUp(props: { value: number }) {
  const [shown, setShown] = useState(props.value);
  const ref = useRef(props.value);
  useEffect(() => {
    const from = ref.current;
    const to = props.value;
    if (from === to) return;
    const start = performance.now();
    const dur = 650;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = Math.round(from + (to - from) * eased);
      ref.current = v;
      setShown(v);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [props.value]);
  return <span>{String(shown)}</span>;
}

const DK = "#0B0D10";

function isLight(hex: string): boolean {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return (r + g + b) / 3 > 190;
}

function starPts(cx: number, cy: number, R: number, r: number, n: number, rot: number): string {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const rad = i % 2 === 0 ? R : r;
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    pts.push(`${(cx + rad * Math.sin(a)).toFixed(1)},${(cy - rad * Math.cos(a)).toFixed(1)}`);
  }
  return pts.join(" ");
}

function drawMark(id: string, p: Palette): ReactNode {
  const A = p.accent;
  const B = p.accent2;
  const T = p.trim;
  const S = p.secondary;
  const P = p.primary;
  switch (id) {
    case "buf":
      return (
        <g>
          <rect x="33" y="18" width="34" height="9" rx="2" fill={A} stroke={DK} strokeWidth="2" />
          {[33, 41, 49].map((y) => (
            <ellipse key={y} cx="50" cy={y} rx="4.5" ry="5" fill="none" stroke={T} strokeWidth="3" />
          ))}
          <circle cx="50" cy="72" r="21" fill={B} stroke={DK} strokeWidth="3" />
          <path d="M32 62 Q50 82 68 62" fill="none" stroke={A} strokeWidth="7" strokeLinecap="round" />
          <path d="M40 62 A12 12 0 0 1 49 54" fill="none" stroke={T} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "mia":
      return (
        <g>
          <path d="M16 60 C16 46 30 40 45 41 C60 42 70 48 76 56 L86 50 C91 58 91 70 84 74 L76 68 C70 77 58 81 44 79 C28 77 16 72 16 60 Z" fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M38 70 C38 80 48 86 56 80 C52 76 46 72 38 70 Z" fill="#B84A58" stroke={DK} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="26" cy="54" r="2.8" fill={DK} />
          <path d="M18 62 q5 4 10 1" fill="none" stroke={DK} strokeWidth="2" strokeLinecap="round" />
          <path d="M8 90 q8 -6 16 0 t16 0 t16 0 t16 0 t16 0" fill="none" stroke={T} strokeWidth="2.5" strokeLinecap="round" opacity="0.75" />
        </g>
      );
    case "ne":
      return (
        <g>
          <path d="M18 88 V38 H29 V48 H35 V38 H46 V48 H52 V38 H63 V48 H69 V38 H80 V88 Z" fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M18 62 H80 M18 75 H80 M34 50 V62 M58 50 V62 M26 62 V75 M50 62 V75 M72 62 V75 M34 75 V88 M62 75 V88" fill="none" stroke={S} strokeWidth="2" />
          <path d="M41 88 V73 a8 8 0 0 1 16 0 V88 Z" fill={DK} stroke={B} strokeWidth="2.5" />
          <path d="M50 36 V16" stroke={B} strokeWidth="2.5" />
          <path d="M50 16 L66 21 L50 27 Z" fill={B} stroke={DK} strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      );
    case "ny-ahc":
      return (
        <g>
          <path d="M12 58 A38 38 0 0 1 88 58" fill="none" stroke={A} strokeWidth="2.5" opacity="0.55" />
          <path d="M22 54 A28 28 0 0 1 78 54" fill="none" stroke={A} strokeWidth="2.5" opacity="0.4" />
          <path d="M50 28 L90 74 L78 78 L68 72 L59 82 L50 76 L41 82 L32 72 L22 78 L10 74 Z" fill={B} stroke={A} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M50 38 V70" stroke={DK} strokeWidth="2" />
          <path d="M50 36 L57 52 L43 52 Z" fill={A} stroke={DK} strokeWidth="1.5" strokeLinejoin="round" />
        </g>
      );
    case "pit":
      return (
        <g>
          <g transform="rotate(32 46 58)">
            <path d="M34 36 H58 L64 54 C68 70 58 84 46 84 C34 84 24 70 28 54 Z" fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
            <rect x="32" y="28" width="28" height="10" rx="3" fill={B} stroke={DK} strokeWidth="2.5" />
            <path d="M29 60 H63" stroke={B} strokeWidth="4" />
          </g>
          <path d="M64 40 C75 46 75 62 72 82" fill="none" stroke={DK} strokeWidth="9" strokeLinecap="round" />
          <path d="M64 40 C75 46 75 62 72 82" fill="none" stroke={B} strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="72" cy="87" rx="13" ry="3.5" fill={A} stroke={DK} strokeWidth="1.5" />
          <circle cx="80" cy="60" r="2" fill={B} />
          <circle cx="84" cy="72" r="1.6" fill={B} />
          <circle cx="66" cy="72" r="1.6" fill={B} />
        </g>
      );
    case "cle":
      return (
        <g>
          <path d="M10 62 H90 L82 78 H20 Z" fill={S} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <rect x="12" y="63" width="76" height="3.5" fill={B} />
          <rect x="12" y="44" width="17" height="18" fill={A} stroke={DK} strokeWidth="2.5" />
          <rect x="15" y="48" width="11" height="4" fill={P} />
          <rect x="68" y="42" width="17" height="20" fill={A} stroke={DK} strokeWidth="2.5" />
          <rect x="72" y="47" width="9" height="4" fill={P} />
          <rect x="74" y="28" width="8" height="14" fill={S} stroke={DK} strokeWidth="2.5" />
          <rect x="74" y="32" width="8" height="3" fill={B} />
          <rect x="36" y="55" width="10" height="7" fill="#6A2E18" stroke={DK} strokeWidth="1.5" />
          <rect x="50" y="55" width="10" height="7" fill="#6A2E18" stroke={DK} strokeWidth="1.5" />
          <path d="M8 88 q8 -6 16 0 t16 0 t16 0 t16 0 t16 0" fill="none" stroke={A} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "cin":
      return (
        <g>
          <path d="M18 80 L22 40 L38 58 L50 32 L62 58 L78 40 L82 80 Z" fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <rect x="18" y="78" width="64" height="11" rx="2" fill={A} stroke={DK} strokeWidth="3" />
          {[22, 50, 78].map((x, i) => (
            <circle key={x} cx={x} cy={i === 1 ? 32 : 40} r="4.8" fill="#8A4FD0" stroke={DK} strokeWidth="2" />
          ))}
          {[32, 50, 68].map((x) => (
            <circle key={x} cx={x} cy="83.5" r="3.2" fill="#8A4FD0" stroke={DK} strokeWidth="1.5" />
          ))}
          <path d="M24 70 L36 62 L50 72 L64 62 L76 70" fill="none" stroke={DK} strokeWidth="2" opacity="0.5" />
        </g>
      );
    case "bal":
      return (
        <g>
          <path d="M12 72 H88 C84 82 74 88 62 88 H34 C24 88 16 82 12 72 Z" fill="#1D3A6B" stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <rect x="14" y="72" width="72" height="4" fill={A} />
          <path d="M28 72 V26 M50 72 V16 M72 72 V30" stroke={T} strokeWidth="2.5" strokeLinecap="round" />
          {[
            { x: 28, t: 26, w: 9 },
            { x: 50, t: 16, w: 10 },
            { x: 72, t: 30, w: 8 },
          ].map((m) => (
            <g key={m.x}>
              <path d={`M${m.x - m.w} ${m.t + 3} Q${m.x} ${m.t + 6} ${m.x + m.w} ${m.t + 3} L${m.x + m.w + 1} ${m.t + 24} Q${m.x} ${m.t + 27} ${m.x - m.w - 1} ${m.t + 24} Z`} fill={A} stroke={DK} strokeWidth="2" strokeLinejoin="round" />
              <path d={`M${m.x - m.w - 1} ${m.t + 27} Q${m.x} ${m.t + 30} ${m.x + m.w + 1} ${m.t + 27} L${m.x + m.w + 2} ${m.t + 44 > 68 ? 68 : m.t + 44} Q${m.x} ${(m.t + 44 > 68 ? 68 : m.t + 44) + 3} ${m.x - m.w - 2} ${m.t + 44 > 68 ? 68 : m.t + 44} Z`} fill={A} stroke={DK} strokeWidth="2" strokeLinejoin="round" />
            </g>
          ))}
          <path d="M50 16 L58 18 L50 21 Z" fill={T} />
          <path d="M8 92 q8 -5 16 0 t16 0 t16 0 t16 0 t16 0" fill="none" stroke="#3E6BB0" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case "hou":
      return (
        <g>
          <path d="M28 88 L45 30 H55 L72 88" fill="none" stroke={DK} strokeWidth="9" strokeLinejoin="round" />
          <path d="M28 88 L45 30 H55 L72 88" fill="none" stroke={A} strokeWidth="5" strokeLinejoin="round" />
          <path d="M34 68 H66 M39 50 H61 M34 68 L61 50 M66 68 L39 50 M28 88 L66 68 M72 88 L34 68" fill="none" stroke={A} strokeWidth="3" />
          <rect x="41" y="20" width="18" height="11" rx="2" fill={B} stroke={DK} strokeWidth="2.5" />
          <rect x="18" y="86" width="64" height="7" rx="2" fill={B} stroke={DK} strokeWidth="2" />
          <circle cx="50" cy="25" r="2.5" fill={DK} />
        </g>
      );
    case "ind":
      return (
        <g>
          <path d="M60 36 L88 28 L91 45 L66 50 Z" fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="44" cy="60" r="26" fill={A} stroke={DK} strokeWidth="3" />
          <path d="M44 34 A26 26 0 0 1 70 60" fill="none" stroke={DK} strokeWidth="3" />
          <circle cx="44" cy="60" r="16" fill="#151515" stroke={DK} strokeWidth="2" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <path key={i} d="M44 60 L44 47" stroke={A} strokeWidth="4" strokeLinecap="round" transform={`rotate(${i * 45 + 12} 44 60)`} />
          ))}
          <circle cx="44" cy="60" r="4" fill={A} stroke={DK} strokeWidth="1.5" />
          <path d="M6 50 H14 M4 60 H12 M6 70 H14" stroke={A} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    case "jax":
      return (
        <g>
          <path d="M44 46 L56 46 L58 66 L68 90 L54 82 L50 94 L46 82 L32 90 L42 66 Z" fill="#7B8895" stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M10 40 C12 30 28 30 50 38 C72 30 88 30 90 40 C88 48 72 46 60 44 L40 44 C28 46 12 48 10 40 Z" fill="#7B8895" stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="17" cy="38" r="3.8" fill={A} stroke={DK} strokeWidth="1.5" />
          <circle cx="83" cy="38" r="3.8" fill={A} stroke={DK} strokeWidth="1.5" />
          <path d="M50 52 V72" stroke={A} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M45 52 L47 58 M55 52 L53 58" stroke={DK} strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case "ten":
      return (
        <g>
          <circle cx="68" cy="36" r="17" fill={B} stroke={DK} strokeWidth="2.5" />
          <circle cx="62" cy="32" r="3" fill="#8F5A28" />
          <circle cx="73" cy="42" r="2.5" fill="#8F5A28" />
          <path d="M36 54 C16 50 16 74 36 72" fill="none" stroke={DK} strokeWidth="10" strokeLinecap="round" />
          <path d="M36 54 C16 50 16 74 36 72" fill="none" stroke={A} strokeWidth="5" strokeLinecap="round" />
          <path d="M40 46 C26 52 26 80 36 86 C44 92 58 92 66 86 C76 80 76 52 62 46 L58 42 H44 Z" fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <rect x="44" y="28" width="14" height="16" rx="2" fill={A} stroke={DK} strokeWidth="3" />
          <rect x="42" y="21" width="18" height="9" rx="3" fill="#7A4A22" stroke={DK} strokeWidth="2.5" />
          <text x="51" y="72" textAnchor="middle" fontSize="15" fontWeight={900} fill={DK}>XXX</text>
        </g>
      );
    case "sel":
      return (
        <g>
          <path d="M12 86 L40 28 L56 52 L64 40 L90 86 Z" fill="#6C7885" stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M40 28 L56 52 L46 56 L40 44 Z" fill="#59656F" />
          <path d="M40 28 L47 40 L36 40 Z" fill={T} />
          <polygon points="52,56 60,52 66,58 61,66 53,64" fill="#A5B0BB" stroke={DK} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="44,64 49,61 53,66 49,71 44,69" fill="#8E9AA7" stroke={DK} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="62,68 69,64 75,70 71,77 63,76" fill="#8E9AA7" stroke={DK} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="70,80 76,77 81,82 77,87 71,86" fill="#A5B0BB" stroke={DK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M16 88 L22 70 L28 88 Z" fill={A} stroke={DK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M26 88 L31 74 L36 88 Z" fill={A} stroke={DK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M8 90 H92" stroke={A} strokeWidth="3" />
        </g>
      );
    case "den":
      return (
        <g>
          <circle cx="74" cy="32" r="9" fill={A} stroke={DK} strokeWidth="2" />
          <path d="M8 88 L34 36 L48 88 Z" fill={S} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M34 36 L48 88 L38 88 Z" fill="#6E1D19" />
          <path d="M40 88 L60 30 L78 88 Z" fill={S} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M60 30 L78 88 L68 88 Z" fill="#6E1D19" />
          <path d="M66 88 L82 50 L94 88 Z" fill={S} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M14 76 H42 M20 64 H35 M46 74 H70 M52 60 H62 M72 74 H88" fill="none" stroke={A} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M6 90 H94" stroke={A} strokeWidth="3" />
        </g>
      );
    case "lv":
      return (
        <g>
          <path d="M34 36 C74 32 78 52 50 56 C24 60 26 82 64 82" fill="none" stroke={DK} strokeWidth="15" strokeLinecap="round" />
          <path d="M34 36 C74 32 78 52 50 56 C24 60 26 82 64 82" fill="none" stroke={A} strokeWidth="10" strokeLinecap="round" />
          <path d="M34 36 C74 32 78 52 50 56 C24 60 26 82 64 82" fill="none" stroke={B} strokeWidth="3" strokeLinecap="round" strokeDasharray="0.1 9" />
          <ellipse cx="26" cy="34" rx="12" ry="8.5" fill={A} stroke={DK} strokeWidth="2.5" transform="rotate(-18 26 34)" />
          <circle cx="24" cy="31" r="2.6" fill={B} stroke={DK} strokeWidth="1" />
          <path d="M14 38 L6 40 M9 39 L5 36 M9 39 L5 42" fill="none" stroke="#FF4D6D" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="71" cy="82" rx="5" ry="3.6" fill={B} stroke={DK} strokeWidth="1.5" />
          <ellipse cx="78" cy="82" rx="4.5" ry="3" fill={B} stroke={DK} strokeWidth="1.5" />
          <ellipse cx="84" cy="82" rx="3.5" ry="2.5" fill={B} stroke={DK} strokeWidth="1.5" />
        </g>
      );
    case "sd":
      return (
        <g>
          <circle cx="34" cy="38" r="14" fill={A} stroke={DK} strokeWidth="2" />
          <path d="M8 88 C8 62 24 40 50 38 C68 37 80 46 80 58 C80 66 72 70 66 66 C62 62 65 56 70 57 C66 50 56 50 52 57 C48 65 54 74 64 78 C70 80 78 80 90 78 V90 H8 Z" fill="#1FA3AB" stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M12 66 C20 48 36 40 52 40 C66 40 76 46 78 56" fill="none" stroke={T} strokeWidth="3" strokeLinecap="round" opacity="0.85" />
          <circle cx="82" cy="46" r="2" fill={T} />
          <circle cx="88" cy="54" r="1.6" fill={T} />
          <path d="M10 86 q6 -5 12 0 t12 0 t12 0 t12 0 t12 0 t12 0" fill="none" stroke={A} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      );
    case "dal":
      return (
        <g>
          <circle cx="50" cy="58" r="36" fill="none" stroke={T} strokeWidth="1.6" opacity="0.6" />
          <circle cx="50" cy="58" r="32" fill="none" stroke={B} strokeWidth="4" />
          <polygon points={starPts(50, 58, 28, 11.5, 5, 0)} fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <polygon points={starPts(50, 58, 14, 5.5, 5, 0)} fill="#6E1414" />
        </g>
      );
    case "ny-nhc":
      return (
        <g>
          <path d="M26 60 C26 36 38 28 50 28 C62 28 74 36 74 60 V76 L64 88 L56 76 H44 L36 88 L26 76 Z" fill="#8B939B" stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M50 28 V54" stroke={A} strokeWidth="6" />
          <path d="M44 22 C46 16 54 16 56 22 L58 34 H42 Z" fill={A} stroke={DK} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M31 54 H69 V64 H55 L50 71 L45 64 H31 Z" fill={DK} />
          <rect x="35" y="56" width="12" height="4" fill={A} />
          <rect x="53" y="56" width="12" height="4" fill={A} />
          <circle cx="32" cy="72" r="2" fill={T} />
          <circle cx="68" cy="72" r="2" fill={T} />
        </g>
      );
    case "phi":
      return (
        <g>
          <path d="M76 18 C54 20 36 36 30 62 L26 82 L34 76 C56 70 74 50 76 18 Z" fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M72 22 C56 40 40 58 28 80" fill="none" stroke={DK} strokeWidth="2.5" />
          <path d="M66 32 L74 38 M58 42 L68 48 M50 52 L60 58 M42 62 L50 68" fill="none" stroke={DK} strokeWidth="2" opacity="0.6" />
          <rect x="44" y="80" width="42" height="12" rx="3" fill={B} stroke={DK} strokeWidth="2.5" />
          <path d="M50 84 H80 M50 88 H72" stroke={DK} strokeWidth="1.6" opacity="0.6" />
          <circle cx="22" cy="88" r="3" fill={S} stroke={A} strokeWidth="1.5" />
        </g>
      );
    case "was":
      return (
        <g>
          <polygon points={starPts(50, 58, 36, 19, 6, 0)} fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <circle key={i} cx={50 + 36 * Math.sin((i * 60 * Math.PI) / 180)} cy={58 - 36 * Math.cos((i * 60 * Math.PI) / 180)} r="5" fill={A} stroke={DK} strokeWidth="2.5" />
          ))}
          <circle cx="50" cy="58" r="14" fill={S} stroke={DK} strokeWidth="2.5" />
          <polygon points={starPts(50, 58, 9, 3.6, 5, 0)} fill={A} />
        </g>
      );
    case "chi":
      return (
        <g>
          <path d="M50 16 C54 34 74 42 74 64 C74 80 64 90 50 90 C36 90 26 80 26 64 C26 52 34 48 36 36 C40 44 46 44 46 34 C46 28 48 22 50 16 Z" fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M50 40 C54 52 66 56 66 68 C66 79 59 85 50 85 C41 85 34 79 34 68 C34 60 40 56 42 50 C45 55 49 54 49 48 Z" fill={B} />
          <path d="M50 62 C53 68 58 70 58 76 C58 81 54 84 50 84 C46 84 42 81 42 76 C42 72 46 70 47 66 C48 68 50 68 50 62 Z" fill="#FFC83D" />
        </g>
      );
    case "det":
      return (
        <g>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <rect key={i} x="43" y="28" width="14" height="13" rx="2" fill={B} stroke={DK} strokeWidth="2" transform={`rotate(${i * 45} 50 58)`} />
          ))}
          <circle cx="50" cy="58" r="24" fill={B} stroke={DK} strokeWidth="3" />
          <circle cx="50" cy="58" r="14" fill={S} stroke={DK} strokeWidth="2.5" />
          <circle cx="50" cy="58" r="6" fill={DK} />
          <g transform="rotate(40 50 58)">
            <rect x="46" y="30" width="8" height="58" rx="3" fill={A} stroke={DK} strokeWidth="2.5" />
            <circle cx="50" cy="26" r="10" fill={A} stroke={DK} strokeWidth="2.5" />
            <circle cx="50" cy="26" r="4" fill={DK} />
            <circle cx="50" cy="88" r="6" fill={A} stroke={DK} strokeWidth="2.5" />
          </g>
        </g>
      );
    case "min":
      return (
        <g>
          <circle cx="50" cy="56" r="34" fill={B} stroke={DK} strokeWidth="3" />
          <g transform="rotate(30 50 58)">
            <rect x="47" y="22" width="7" height="68" rx="3" fill="#8A5A2B" stroke={DK} strokeWidth="2.5" />
            <path d="M54 26 C76 20 84 42 72 56 L54 48 Z" fill="#C42A2A" stroke={DK} strokeWidth="3" strokeLinejoin="round" />
            <path d="M72 30 C80 38 78 50 72 56" fill="none" stroke="#B8C0C8" strokeWidth="3" strokeLinecap="round" />
            <rect x="40" y="28" width="9" height="16" rx="2" fill="#C42A2A" stroke={DK} strokeWidth="2.5" />
          </g>
        </g>
      );
    case "mil":
      return (
        <g>
          <circle cx="26" cy="74" r="14" fill="none" stroke={DK} strokeWidth="9" />
          <circle cx="26" cy="74" r="14" fill="none" stroke={T} strokeWidth="4.5" />
          <circle cx="76" cy="74" r="14" fill="none" stroke={DK} strokeWidth="9" />
          <circle cx="76" cy="74" r="14" fill="none" stroke={T} strokeWidth="4.5" />
          <path d="M26 74 L40 56 H62 L76 74" fill="none" stroke={DK} strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" />
          <path d="M26 74 L40 56 H62 L76 74" fill="none" stroke={A} strokeWidth="5.5" strokeLinejoin="round" strokeLinecap="round" />
          <ellipse cx="54" cy="50" rx="13" ry="7" fill={A} stroke={DK} strokeWidth="2.5" />
          <path d="M30 52 Q38 44 46 52 Z" fill={S} stroke={DK} strokeWidth="2" strokeLinejoin="round" />
          <rect x="45" y="58" width="6" height="12" rx="1" fill={T} stroke={DK} strokeWidth="1.5" transform="rotate(-20 48 64)" />
          <rect x="53" y="58" width="6" height="12" rx="1" fill={T} stroke={DK} strokeWidth="1.5" transform="rotate(20 56 64)" />
          <path d="M68 48 L72 36 H80" fill="none" stroke={T} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M68 50 L76 74" stroke={T} strokeWidth="4" strokeLinecap="round" />
          <circle cx="68" cy="48" r="4.5" fill={T} stroke={DK} strokeWidth="1.5" />
        </g>
      );
    case "atl":
      return (
        <g>
          <g>
            <path d="M47 52 L10 30 L20 42 L6 46 L20 54 L10 62 L26 62 L20 74 L47 66 Z" fill={B} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
            <path d="M44 54 L18 42 M44 58 L16 54 M44 62 L22 64" fill="none" stroke={A} strokeWidth="2.5" strokeLinecap="round" />
          </g>
          <g transform="translate(100 0) scale(-1 1)">
            <path d="M47 52 L10 30 L20 42 L6 46 L20 54 L10 62 L26 62 L20 74 L47 66 Z" fill={B} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
            <path d="M44 54 L18 42 M44 58 L16 54 M44 62 L22 64" fill="none" stroke={A} strokeWidth="2.5" strokeLinecap="round" />
          </g>
          <path d="M50 22 L46 10 M50 22 L50 8 M50 22 L54 10" fill="none" stroke={B} strokeWidth="3" strokeLinecap="round" />
          <path d="M50 20 C57 30 57 46 55 62 L50 80 L45 62 C43 46 43 30 50 20 Z" fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <circle cx="50" cy="34" r="2" fill={DK} />
          <path d="M50 78 C42 80 38 88 40 93 C44 89 48 89 50 86 C52 89 56 89 60 93 C62 88 58 80 50 78 Z" fill={B} stroke={DK} strokeWidth="2.5" strokeLinejoin="round" />
        </g>
      );
    case "car":
      return (
        <g>
          <path d="M24 68 L76 92" stroke={DK} strokeWidth="9" strokeLinecap="round" />
          <path d="M76 68 L24 92" stroke={DK} strokeWidth="9" strokeLinecap="round" />
          <path d="M24 68 L76 92" stroke="#9AA9AF" strokeWidth="5" strokeLinecap="round" />
          <path d="M76 68 L24 92" stroke="#9AA9AF" strokeWidth="5" strokeLinecap="round" />
          <circle cx="22" cy="66" r="5" fill={A} stroke={DK} strokeWidth="2" />
          <circle cx="78" cy="66" r="5" fill={A} stroke={DK} strokeWidth="2" />
          <path d="M14 62 C24 40 38 32 50 32 C62 32 76 40 86 62 C72 55 62 53 50 53 C38 53 28 55 14 62 Z" fill="#222831" stroke={A} strokeWidth="3.5" strokeLinejoin="round" />
          <path d="M20 58 C32 52 68 52 80 58" fill="none" stroke={A} strokeWidth="4" strokeLinecap="round" />
          <circle cx="50" cy="44" r="7" fill="#E6E0D4" stroke={DK} strokeWidth="2" />
          <circle cx="47" cy="43" r="1.8" fill={DK} />
          <circle cx="53" cy="43" r="1.8" fill={DK} />
          <path d="M47 49 H53" stroke={DK} strokeWidth="1.6" />
        </g>
      );
    case "no":
      return (
        <g>
          <ellipse cx="28" cy="36" rx="6.5" ry="17" fill={S} stroke={DK} strokeWidth="2.5" transform="rotate(-38 28 36)" />
          <ellipse cx="72" cy="36" rx="6.5" ry="17" fill="#8A3DB8" stroke={DK} strokeWidth="2.5" transform="rotate(38 72 36)" />
          <ellipse cx="50" cy="28" rx="5.5" ry="15" fill={A} stroke={DK} strokeWidth="2.5" />
          <path d="M16 58 C16 46 34 44 50 52 C66 44 84 46 84 58 C84 72 68 76 58 68 L50 64 L42 68 C32 76 16 72 16 58 Z" fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M26 56 C30 49 42 51 45 60 C39 64 28 63 26 56 Z" fill="#2A0B3C" />
          <path d="M74 56 C70 49 58 51 55 60 C61 64 72 63 74 56 Z" fill="#2A0B3C" />
          <polygon points="50,45 55,53 50,61 45,53" fill={S} stroke={DK} strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="20" cy="62" r="2.2" fill={S} />
          <circle cx="80" cy="62" r="2.2" fill="#8A3DB8" />
        </g>
      );
    case "tb":
      return (
        <g>
          <path d="M26 46 H74 L58 64 L54 80 H46 L42 64 Z" fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M32 54 H68 M39 62 H61 M44 70 H56" fill="none" stroke={DK} strokeWidth="2.5" opacity="0.35" />
          <path d="M14 36 C14 24 30 22 34 30 C38 20 56 20 60 30 C66 22 84 26 82 38 C82 46 76 48 70 46 H24 C16 48 12 42 14 36 Z" fill="#7C8A96" stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M26 90 Q38 74 50 82 Q62 74 74 90" fill="none" stroke={A} strokeWidth="4" strokeLinecap="round" />
          <circle cx="30" cy="76" r="2.2" fill={A} />
          <circle cx="72" cy="72" r="2.2" fill={A} />
          <circle cx="22" cy="84" r="1.8" fill={A} />
        </g>
      );
    case "sum":
      return (
        <g>
          <path d="M4 86 L28 50 L46 86 Z" fill={T} stroke={DK} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M22 86 L56 24 L92 86 Z" fill="#3C4249" stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <path d="M56 24 L92 86 L74 86 L60 52 Z" fill="#2A2E33" />
          <path d="M52 52 C47 64 54 72 46 86 H64 C59 72 66 62 60 52 Z" fill="#2F6FA8" />
          <path d="M56 24 L67 44 L60 40 L55 48 L49 41 L45 44 Z" fill={A} stroke={DK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M10 90 Q54 64 94 90" fill="none" stroke={B} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M22 90 Q54 74 82 90" fill="none" stroke={B} strokeWidth="3" strokeLinecap="round" />
          <circle cx="30" cy="82" r="2.2" fill={T} />
          <circle cx="72" cy="80" r="2.2" fill={T} />
        </g>
      );
    case "sea":
      return (
        <g>
          <path d="M50 58 A6 6 0 0 1 62 58 A12 12 0 0 1 38 58 A18 18 0 0 1 74 58 A24 24 0 0 1 26 58" fill="none" stroke={DK} strokeWidth="11" strokeLinecap="round" />
          <path d="M50 58 A6 6 0 0 1 62 58 A12 12 0 0 1 38 58 A18 18 0 0 1 74 58 A24 24 0 0 1 26 58" fill="none" stroke={A} strokeWidth="7" strokeLinecap="round" />
          <path d="M50 58 A6 6 0 0 1 62 58 A12 12 0 0 1 38 58 A18 18 0 0 1 74 58" fill="none" stroke={T} strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
          <path d="M14 92 C8 80 20 76 14 64" fill="none" stroke={B} strokeWidth="4" strokeLinecap="round" />
          <path d="M86 92 C92 80 80 76 86 64" fill="none" stroke={B} strokeWidth="4" strokeLinecap="round" />
          <circle cx="26" cy="34" r="2.2" fill={T} />
          <circle cx="78" cy="34" r="2.2" fill={T} />
        </g>
      );
    case "sj":
      return (
        <g>
          <path d="M8 92 V70 L20 60 V50 L24 44 L28 50 V58 L36 52 L44 60 V92 Z" fill="#14091F" stroke={A} strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M60 92 V64 L72 54 L84 64 V92 Z" fill="#14091F" stroke={A} strokeWidth="1.5" strokeLinejoin="round" />
          <rect x="68" y="70" width="7" height="9" fill={T} opacity="0.85" />
          <path d="M30 86 V50 C30 34 40 26 50 26 C60 26 70 34 70 50 V86 L62 79 L56 88 L50 79 L44 88 L38 79 Z" fill={A} stroke={DK} strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="43" cy="46" rx="4.5" ry="6.5" fill={DK} />
          <ellipse cx="57" cy="46" rx="4.5" ry="6.5" fill={DK} />
          <ellipse cx="50" cy="62" rx="4" ry="5.5" fill={DK} />
        </g>
      );
    case "la":
      return (
        <g>
          <rect x="12" y="26" width="76" height="64" rx="4" fill="#2A2A2E" stroke={DK} strokeWidth="3" />
          <path d="M12 40 H42 M12 56 H36 M58 44 H88 M64 62 H88 M12 74 H40 M60 78 H88" fill="none" stroke="#3A3A40" strokeWidth="2.5" />
          <path d="M44 24 L54 40 L43 52 L56 66 L45 78 L52 92 L62 92 L55 78 L66 66 L53 52 L64 40 L54 24 Z" fill={B} stroke={A} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M8 58 L22 58 L28 44 L36 74 L44 50 L52 68 L60 42 L68 70 L76 54 L92 58" fill="none" stroke={DK} strokeWidth="7" strokeLinejoin="round" strokeLinecap="round" />
          <path d="M8 58 L22 58 L28 44 L36 74 L44 50 L52 68 L60 42 L68 70 L76 54 L92 58" fill="none" stroke={A} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
        </g>
      );
    default:
      return null;
  }
}

function Badge(props: { team: Team; size: number }) {
  const { team, size } = props;
  const p = pal(team);
  const rid = useRef(`bd-${team.id}-${size}-${Math.random().toString(36).slice(2, 8)}`);
  const gid = rid.current;
  const shield = "M50 4 L92 16 V54 C92 80 72 98 50 106 C28 98 8 80 8 54 V16 Z";
  const hex = "M50 3 L93 27 V83 L50 107 L7 83 V27 Z";
  const path = team.conf === "AHC" ? shield : hex;
  const confColor = team.conf === "AHC" ? "#FF3B6B" : "#3DD9FF";
  const edge = isLight(p.trim) ? p.accent : p.trim;
  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 100 110" role="img" aria-label={`${teamName(team)} logo`}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.secondary} />
          <stop offset="1" stopColor={p.primary} />
        </linearGradient>
        <radialGradient id={`${gid}v`} cx="0.5" cy="0.45" r="0.7">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.5" />
        </radialGradient>
      </defs>
      <path d={path} fill={`url(#${gid})`} />
      <path d={path} fill={`url(#${gid}v)`} />
      <path d={path} fill="none" stroke={edge} strokeWidth="4" strokeLinejoin="round" />
      <path d={path} fill="none" stroke={confColor} strokeWidth="1.6" strokeLinejoin="round" opacity="0.9" transform="translate(50 55) scale(0.9) translate(-50 -55)" />
      <g transform="translate(50 56) scale(0.8) translate(-50 -56)">{drawMark(team.id, p)}</g>
    </svg>
  );
}

function BadgeOld(props: { team: Team; size: number }) {
  const { team, size } = props;
  const p = pal(team);
  const named = team.nick !== null;
  const rid = useRef(`bd-${team.id}-${size}-${Math.random().toString(36).slice(2, 8)}`);
  const gid = rid.current;
  const shield = "M50 4 L92 16 V54 C92 80 72 98 50 106 C28 98 8 80 8 54 V16 Z";
  const hex = "M50 3 L93 27 V83 L50 107 L7 83 V27 Z";
  const path = team.conf === "AHC" ? shield : hex;
  const text = mono(team);
  return (
    <svg width={props.size} height={props.size * 1.1} viewBox="0 0 100 110" role="img" aria-label={`${teamName(team)} badge`}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={named ? p.secondary : "#33415C"} />
          <stop offset="0.45" stopColor={named ? p.accent : "#33415C"} />
          <stop offset="1" stopColor={named ? p.primary : "#121A2B"} />
        </linearGradient>
      </defs>
      <path d={path} fill={`url(#${gid})`} stroke={named ? p.trim : "rgba(255,255,255,0.5)"} strokeWidth={3.5} strokeLinejoin="round" />
      <path d={path} fill="none" stroke="rgba(0,0,0,0.4)" strokeWidth={1.5} transform="translate(50 55) scale(0.84) translate(-50 -55)" />
      {named ? (
        <text x="50" y={text.length > 1 ? 68 : 71} textAnchor="middle" fontSize={text.length > 1 ? 38 : 50} fontWeight={900} fill={p.ink} stroke="rgba(0,0,0,0.55)" strokeWidth="3" paintOrder="stroke" style={{ letterSpacing: "-0.02em" }}>
          {text}
        </text>
      ) : (
        <g>
          <rect x="36" y="52" width="28" height="22" rx="4" fill="#94A3B8" />
          <path d="M41 52 V46 a9 9 0 0 1 18 0 V52" fill="none" stroke="#94A3B8" strokeWidth="4" />
        </g>
      )}
    </svg>
  );
}

function Swatches(props: { p: Palette }) {
  const colors = [props.p.primary, props.p.secondary, props.p.accent, props.p.accent2, props.p.trim];
  const unique: string[] = [];
  for (const c of colors) if (unique.indexOf(c) === -1) unique.push(c);
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
      {unique.map((c) => (
        <span key={c} title={c} style={{ width: 18, height: 18, borderRadius: 4, background: c, border: "1px solid rgba(255,255,255,0.28)", boxShadow: "0 0 8px rgba(0,0,0,0.4)" }} />
      ))}
    </div>
  );
}

function MoraineSchedule(props: { onOpen: (id: string) => void }) {
  const theme = useGrokTheme();
  const mono = theme.font.mono;
  return (
    <div style={{ marginTop: 22 }}>
      <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase", color: MO_CY, marginBottom: 6 }}>2027 regular season</div>
      <div style={{ fontSize: 13, color: "rgba(232,224,255,0.64)", fontWeight: 600, marginBottom: 12 }}>Mar 7–Aug 15, 2027 · 34 games, byes in Weeks 7 and 15, 17 home / 17 away. A two-game week has a midweek game and a weekend game. Times in Summitbrook (Cordilleran, ET−4) and ET. Wild Card opens Sat, Aug 21. Giga Bowl XLVI is Sat, Sep 11, in prime time. {SEEDS ? "A playoff game is listed here once it is set. The Giga Bowl venue is TBD." : "Those kickoff times, and the Giga Bowl venue, are TBD."}</div>
      <div style={{ overflowX: "auto" }}>
        <div style={{ minWidth: 760 }}>
          {moraineRows().map((row) => {
            const g = row.g;
            const sb = g ? SLOT_BADGE[g.slot] : undefined;
            const opp = row.opp ? TEAM_BY_ID[row.opp] : null;
            const bye = row.ha === "BYE";
            const res = opp ? (row.ha === "H" ? resultFor(row.wk, "sum", opp.id) : resultFor(row.wk, opp.id, "sum")) : undefined;
            const mf = res ? (row.ha === "H" ? res.hs : res.as) : 0;
            const ma = res ? (row.ha === "H" ? res.as : res.hs) : 0;
            return (
              <div key={`${row.wk}-${row.opp || "bye"}`} style={{ display: "grid", gridTemplateColumns: "52px 96px 1fr 178px 40px 110px", gap: 10, alignItems: "center", padding: "8px 10px", borderBottom: "1px solid rgba(214,200,255,0.12)", opacity: bye ? 0.55 : 1 }}>
                <div style={{ fontFamily: mono, fontWeight: 800, fontSize: 13, color: MO_CY }}>{wkTag(row.wk)}</div>
                <div style={{ fontWeight: 700, fontSize: 13, color: "#F5F2FF" }}>{g ? `${gDay(g)} ${row.date}` : `Wk of ${row.date}`}</div>
                {opp ? (
                  <button className="mlh-btn" onClick={() => props.onOpen(opp.id)} style={{ display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", color: "#fff", textAlign: "left", padding: 0 }}>
                    <Badge team={opp} size={26} />
                    <span style={{ fontWeight: 800, fontSize: 14 }}>{teamName(opp)}</span>
                  </button>
                ) : (
                  <div style={{ fontWeight: 800, fontSize: 14, letterSpacing: "0.14em", color: "rgba(232,224,255,0.5)" }}>BYE</div>
                )}
                <div style={{ minWidth: 0 }}>
                  {g ? (
                    <Fragment>
                      <div style={{ fontFamily: mono, fontWeight: 800, fontSize: 12.5, color: "#F5F2FF" }}>{`${sbTime(g)} CRT · ${fmt12(g.et)} ET`}</div>
                      {sb ? <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: sb.c, marginTop: 2 }}>{sb.label}</div> : null}
                    </Fragment>
                  ) : null}
                </div>
                <div style={{ fontFamily: mono, fontWeight: 900, fontSize: 13, textAlign: "right", color: bye ? "rgba(232,224,255,0.4)" : row.ha === "H" ? MO_CY : MO_RST }}>{row.wk === 28 ? "N" : row.ha}</div>
                <div style={{ fontFamily: mono, fontWeight: 900, fontSize: 13, textAlign: "right", color: res ? (mf > ma ? GRN : HOT) : "rgba(232,224,255,0.4)" }}>{res ? `${mf > ma ? "W" : "L"} ${mf}–${ma}${res.ot ? " " + otLabel(res.ot) : ""}` : bye ? "" : "—"}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Wordmark(props: { uid: string; big: boolean }) {
  const u = props.uid;
  return (
    <svg width="100%" viewBox="0 0 1000 290" role="img" aria-label="Major League Harrow">
      <defs>
        <linearGradient id={`${u}g`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="0" spreadMethod="repeat">
          <stop offset="0" stopColor="#C4B5FD" />
          <stop offset="0.35" stopColor="#FF8FC7" />
          <stop offset="0.65" stopColor="#6EE7F9" />
          <stop offset="1" stopColor="#C4B5FD" />
          <animateTransform attributeName="gradientTransform" type="translate" from="-1000 0" to="0 0" dur="9s" repeatCount="indefinite" />
        </linearGradient>
        <filter id={`${u}f`} x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
      </defs>
      <text x="10" y="62" fontSize="44" fontWeight={600} fill="#E9E3FF" fillOpacity="0.78" style={{ letterSpacing: "0.34em" }}>
        MAJOR LEAGUE
      </text>
      <text x="0" y="250" fontSize="212" fontWeight={800} fill="#8B5CF6" filter={`url(#${u}f)`} opacity="0.75" style={{ letterSpacing: "-0.045em" }}>
        Harrow
      </text>
      <text x="0" y="250" fontSize="212" fontWeight={800} fill={`url(#${u}g)`} style={{ letterSpacing: "-0.045em" }}>
        Harrow
      </text>
    </svg>
  );
}

function NavMark() {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" role="img" aria-label="MLH">
      <defs>
        <linearGradient id="navg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6EE7F9" />
          <stop offset="0.5" stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#FF5FA2" />
        </linearGradient>
        <radialGradient id="navs" cx="0.3" cy="0.2" r="0.8">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="2" y="2" width="40" height="40" rx="13" fill="url(#navg)" />
      <rect x="2" y="2" width="40" height="40" rx="13" fill="url(#navs)" />
      <rect x="2.5" y="2.5" width="39" height="39" rx="12.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" />
      <text x="22" y="27.5" textAnchor="middle" fontSize="14" fontWeight={800} fill="#1A0F45" style={{ letterSpacing: "0.02em" }}>
        MLH
      </text>
    </svg>
  );
}


function HeroRing(props: { teamId: string }) {
  const theme = useGrokTheme();
  const mono = theme.font.mono;
  const [now, setNow] = useState<number>(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const clubId = TEAM_BY_ID[props.teamId] ? props.teamId : "sum";
  const club = TEAM_BY_ID[clubId];
  const games = teamGames(clubId);
  const nick = club.nick || club.city;
  const isMo = clubId === "sum";
  const nextG: SGame | null = games.find((g) => g.ms > now) || null;
  const left = nextG ? Math.max(0, nextG.ms - now) : 0;
  const hg: SGame = nextG || games[games.length - 1];
  const oppT = TEAM_BY_ID[hg.h === clubId ? hg.a : hg.h];
  const hHome = hg.h === clubId;
  const days = Math.floor(left / 86400000);
  const hrs = Math.floor((left % 86400000) / 3600000);
  const mins = Math.floor((left % 3600000) / 60000);
  const secs = Math.floor((left % 60000) / 1000);
  const pad = (n: number): string => (n < 10 ? `0${n}` : String(n));
  const R = 168;
  const C = 2 * Math.PI * R;
  const R2 = 146;
  const C2 = 2 * Math.PI * R2;
  const dayFrac = left > 0 ? 1 - (left % 86400000) / 86400000 : 1;
  const secFrac = left > 0 ? 1 - (left % 60000) / 60000 : 1;
  const dash = `${(C * Math.max(0.004, dayFrac)).toFixed(1)} ${C.toFixed(1)}`;
  const ticks: number[] = [];
  for (let i = 0; i < 60; i++) ticks.push(i);
  const openerNote = isMo && hg === M_OPENER ? " · Season opener" : isMo && hg === M_HOME_OPENER ? " · Home opener" : "";
  const kickLine = isMo
    ? `${sbTime(hg)} Summitbrook (CRT) · ${fmt12(hg.et)} ET${SLOT_BADGE[hg.slot] ? " · " + SLOT_BADGE[hg.slot].label : ""}`
    : `${kickText(hg)}${SLOT_BADGE[hg.slot] ? " · " + SLOT_BADGE[hg.slot].label : ""}`;
  return (
    <div style={{ width: "100%", maxWidth: 440 }}>
      <div style={{ position: "relative", width: "100%", aspectRatio: "1 / 1" }}>
        <svg viewBox="0 0 400 400" width="100%" height="100%" style={{ position: "absolute", inset: 0, overflow: "visible" }} aria-hidden="true">
          <defs>
            <linearGradient id="hr-arc" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#6EE7F9" />
              <stop offset="0.5" stopColor="#A78BFA" />
              <stop offset="1" stopColor="#FF5FA2" />
            </linearGradient>
            <radialGradient id="hr-core" cx="0.5" cy="0.4" r="0.62">
              <stop offset="0" stopColor="#8B5CF6" stopOpacity="0.6" />
              <stop offset="0.65" stopColor="#3B1D8F" stopOpacity="0.35" />
              <stop offset="1" stopColor="#160C38" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="hr-sheen" cx="0.36" cy="0.22" r="0.75">
              <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.3" />
              <stop offset="0.5" stopColor="#FFFFFF" stopOpacity="0.04" />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
            <filter id="hr-blur" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="12" />
            </filter>
          </defs>
          <circle className="mlh-breathe" cx="200" cy="200" r="198" fill="url(#hr-core)" />
          <g>
            {ticks.map((i) => {
              const a = (i / 60) * Math.PI * 2;
              const long = i % 5 === 0;
              const r1 = long ? 185 : 189;
              return <line key={i} x1={200 + r1 * Math.sin(a)} y1={200 - r1 * Math.cos(a)} x2={200 + 194 * Math.sin(a)} y2={200 - 194 * Math.cos(a)} stroke="#FFFFFF" strokeOpacity={long ? 0.42 : 0.16} strokeWidth={long ? 2 : 1} strokeLinecap="round" />;
            })}
          </g>
          <circle cx="200" cy="200" r={R} fill="none" stroke="#FFFFFF" strokeOpacity="0.08" strokeWidth="22" />
          <circle cx="200" cy="200" r={R} fill="none" stroke="url(#hr-arc)" strokeWidth="22" strokeLinecap="round" strokeDasharray={dash} transform="rotate(-90 200 200)" filter="url(#hr-blur)" opacity="0.85" />
          <circle cx="200" cy="200" r={R} fill="none" stroke="url(#hr-arc)" strokeWidth="22" strokeLinecap="round" strokeDasharray={dash} transform="rotate(-90 200 200)" />
          <circle cx="200" cy="200" r={R2} fill="none" stroke="#FFFFFF" strokeOpacity="0.07" strokeWidth="4" />
          <circle cx="200" cy="200" r={R2} fill="none" stroke="#E9E3FF" strokeOpacity="0.75" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(C2 * Math.max(0.004, secFrac)).toFixed(1)} ${C2.toFixed(1)}`} transform="rotate(-90 200 200)" />
          <g className="mlh-spin">
            <circle cx="200" cy={200 - R} r="14" fill="#C4B5FD" opacity="0.45" filter="url(#hr-blur)" />
            <circle cx="200" cy={200 - R} r="4.5" fill="#FFFFFF" opacity="0.9" />
          </g>
          <circle cx="200" cy="200" r="128" fill="#1A0F45" fillOpacity="0.55" stroke="#FFFFFF" strokeOpacity="0.14" />
          <circle cx="200" cy="200" r="128" fill="url(#hr-sheen)" />
        </svg>
        <div style={{ position: "absolute", inset: "19%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 3 }}>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: "#C4B5FD" }}>{nextG ? (isMo ? "Moraine kickoff in" : `${nick} kickoff in`) : doneLine(clubId)}</div>
          <div style={{ fontSize: "clamp(52px, 9vw, 92px)", fontWeight: 700, lineHeight: 1, letterSpacing: "-0.04em", backgroundImage: "linear-gradient(135deg, #FFFFFF 0%, #C4B5FD 45%, #FF8FC7 100%)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>{days}</div>
          <div style={{ fontSize: 12, fontWeight: 600, color: MUT, marginTop: -2 }}>{days === 1 ? "day" : "days"}</div>
          <div style={{ fontFamily: mono, fontSize: "clamp(13px, 2vw, 16px)", fontWeight: 700, color: "#FFFFFF", letterSpacing: "0.06em", marginTop: 4 }}>{`${pad(hrs)} : ${pad(mins)} : ${pad(secs)}`}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
            <Badge team={club} size={36} />
            <span style={{ fontSize: 12, fontWeight: 700, color: MUT }}>{hHome || hg.w === 28 ? "vs" : "at"}</span>
            <Badge team={oppT} size={36} />
          </div>
        </div>
      </div>
      <div style={{ textAlign: "center", marginTop: 6 }}>
        <div style={{ fontSize: 18, fontWeight: 700, color: "#FFFFFF", letterSpacing: "-0.01em" }}>{`${isMo ? "Moraine" : nick} ${hHome || hg.w === 28 ? "vs" : "at"} ${teamName(oppT)}`}</div>
        <div style={{ fontSize: 13, color: MUT, fontWeight: 500, marginTop: 2 }}>{`${wkName(hg.w)} · ${gLong(hg)}${openerNote}`}</div>
        <div style={{ fontSize: 12.5, color: "#FFFFFF", fontWeight: 600, marginTop: 4 }}>{kickLine}</div>
        {now < LEAGUE_FIRST.ms ? <div style={{ fontSize: 11.5, color: DIM, fontWeight: 500, marginTop: 4 }}>{`League's first kickoff: ${gDay(LEAGUE_FIRST)}, ${gDate(LEAGUE_FIRST)} · ${fmt12(LEAGUE_FIRST.et)} ET`}</div> : null}
      </div>
    </div>
  );
}

const NAV_GEM: { [k: string]: string[] } = {
  home: ["#C4B5FD", "#6D28D9"],
  scores: ["#FF9ACB", "#DB2777"],
  standings: ["#7DEBFA", "#2563EB"],
  schedule: ["#FFD99A", "#EA580C"],
  playoffs: ["#FDE68A", "#B45309"],
  league: ["#FDBA74", "#C2410C"],
  teams: ["#D8B4FE", "#7C3AED"],
  scoreboard: ["#7CF5CF", "#0F9D8A"],
  rules: ["#A5B4FC", "#4338CA"],
};

function NavIcon(props: { id: Tab; uid: string; size: number }) {
  const c = NAV_GEM[props.id];
  const g = `ng-${props.uid}-${props.id}`;
  const ink = "#FFFFFF";
  let glyph: ReactNode = null;
  if (props.id === "home") glyph = <path d="M12 21 L20 13.5 L28 21 V28.5 H22.5 V23.5 H17.5 V28.5 H12 Z" fill={ink} />;
  else if (props.id === "scores")
    glyph = (
      <g fill={ink}>
        <rect x="11" y="13.5" width="18" height="14" rx="3.5" fillOpacity="0.35" />
        <rect x="14" y="17" width="4.5" height="7" rx="1.2" />
        <rect x="21.5" y="17" width="4.5" height="7" rx="1.2" />
      </g>
    );
  else if (props.id === "standings")
    glyph = (
      <g fill={ink}>
        <rect x="12" y="20" width="4.5" height="8" rx="1.5" />
        <rect x="17.75" y="13" width="4.5" height="15" rx="1.5" />
        <rect x="23.5" y="17" width="4.5" height="11" rx="1.5" />
      </g>
    );
  else if (props.id === "schedule")
    glyph = (
      <g>
        <rect x="11.5" y="13.5" width="17" height="15" rx="3.5" fill={ink} fillOpacity="0.3" stroke={ink} strokeWidth="1.8" />
        <line x1="11.5" y1="18" x2="28.5" y2="18" stroke={ink} strokeWidth="1.8" />
        <line x1="15.5" y1="11.5" x2="15.5" y2="15" stroke={ink} strokeWidth="2" strokeLinecap="round" />
        <line x1="24.5" y1="11.5" x2="24.5" y2="15" stroke={ink} strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="22.8" r="1.4" fill={ink} />
        <circle cx="20" cy="22.8" r="1.4" fill={ink} />
        <circle cx="24" cy="22.8" r="1.4" fill={ink} />
      </g>
    );
  else if (props.id === "playoffs")
    glyph = (
      <g fill={ink}>
        <path d="M16 12 H24 V18.5 A4 4 0 0 1 16 18.5 Z" />
        <path d="M16 14.2 H13.2 A3.2 3.2 0 0 0 16.2 18.6" fill="none" stroke={ink} strokeWidth="1.7" />
        <path d="M24 14.2 H26.8 A3.2 3.2 0 0 1 23.8 18.6" fill="none" stroke={ink} strokeWidth="1.7" />
        <rect x="18.4" y="22.2" width="3.2" height="4.2" rx="0.6" />
        <rect x="14.5" y="26.2" width="11" height="2.4" rx="1" />
      </g>
    );
  else if (props.id === "league")
    glyph = (
      <g fill={ink} stroke={ink} strokeWidth="1.7" strokeLinecap="round">
        <circle cx="14" cy="15" r="1.7" fill={ink} stroke="none" />
        <circle cx="14" cy="22" r="1.7" fill={ink} stroke="none" />
        <circle cx="14" cy="29" r="1.7" fill={ink} stroke="none" />
        <line x1="14" y1="16.8" x2="14" y2="20.2" />
        <line x1="14" y1="23.8" x2="14" y2="27.2" />
        <line x1="17.2" y1="15" x2="28" y2="15" />
        <line x1="17.2" y1="22" x2="26" y2="22" />
        <line x1="17.2" y1="29" x2="24" y2="29" />
      </g>
    );
  else if (props.id === "teams")
    glyph = (
      <g fill={ink}>
        <path d="M20 11 L28 14 V20 C28 25 24.5 28 20 29.5 C15.5 28 12 25 12 20 V14 Z" fillOpacity="0.4" />
        <path d="M20 14 L25.5 16 V20.2 C25.5 23.6 23.2 25.7 20 26.8 C16.8 25.7 14.5 23.6 14.5 20.2 V16 Z" />
      </g>
    );
  else if (props.id === "scoreboard")
    glyph = (
      <g>
        <circle cx="20" cy="21" r="8.5" fill={ink} fillOpacity="0.3" stroke={ink} strokeWidth="1.8" />
        <line x1="20" y1="21" x2="24.5" y2="16.5" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="20" cy="21" r="1.8" fill={ink} />
      </g>
    );
  else
    glyph = (
      <g fill={ink}>
        <path d="M11.5 13.5 H18 A2.5 2.5 0 0 1 20 14.5 V28.5 A2.5 2.5 0 0 0 18 27.5 H11.5 Z" />
        <path d="M28.5 13.5 H22 A2.5 2.5 0 0 0 20 14.5 V28.5 A2.5 2.5 0 0 1 22 27.5 H28.5 Z" fillOpacity="0.7" />
      </g>
    );
  return (
    <span className="mlh-gem">
      <svg width={props.size} height={props.size} viewBox="0 0 40 40" aria-hidden="true">
        <defs>
          <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={c[0]} />
            <stop offset="1" stopColor={c[1]} />
          </linearGradient>
          <radialGradient id={`${g}s`} cx="0.3" cy="0.15" r="0.75">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.6" />
            <stop offset="0.55" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${g}d`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.6" stopColor="#000000" stopOpacity="0" />
            <stop offset="1" stopColor="#000000" stopOpacity="0.28" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="36" height="36" rx="12" fill={`url(#${g})`} />
        <rect x="2" y="2" width="36" height="36" rx="12" fill={`url(#${g}d)`} />
        <rect x="2" y="2" width="36" height="36" rx="12" fill={`url(#${g}s)`} />
        <rect x="2.5" y="2.5" width="35" height="35" rx="11.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" />
        <g opacity="0.96">{glyph}</g>
      </svg>
    </span>
  );
}

function FieldSVG() {
  const X0 = 100;
  const Y0 = 120;
  const S = 9;
  const xAt = (yd: number) => X0 + yd * S;
  const FH = (160 / 3) * S;
  const stripes: number[] = [];
  for (let i = 0; i < 12; i++) stripes.push(i);
  const lines: number[] = [];
  for (let yd = 20; yd <= 100; yd += 10) lines.push(yd);
  const ticks: number[] = [];
  for (let yd = 11; yd < 110; yd++) if (yd % 5 !== 0) ticks.push(yd);
  const hashes = [(70.75 / 3) * S, FH - (70.75 / 3) * S];
  const post = (18.5 / 6) * S;
  const nums: { yd: number; t: string }[] = lines.map((yd) => ({ yd, t: String(yd <= 60 ? yd - 10 : 110 - yd) }));
  const label: CSSProperties = { fontWeight: 800, letterSpacing: "0.12em" };
  return (
    <svg width="100%" viewBox="0 0 1320 710" role="img" aria-label="Field diagram for harrow: 100-yard field of play, 10-yard end zones, 53 and a third yards wide, midfield at the 50, goalposts on both end lines, outdoors">
      <defs>
        <linearGradient id="fzA" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={HOT} stopOpacity="0.85" />
          <stop offset="1" stopColor={HOT} stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id="fzN" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor={CY} stopOpacity="0.85" />
          <stop offset="1" stopColor={CY} stopOpacity="0.28" />
        </linearGradient>
        <radialGradient id="fglow" cx="0.5" cy="0.5" r="0.6">
          <stop offset="0" stopColor="rgba(110,231,249,0.28)" />
          <stop offset="1" stopColor="rgba(110,231,249,0)" />
        </radialGradient>
        <filter id="fgl" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="7" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect x="0" y="0" width="1320" height="710" fill="#050A14" />
      <rect x="64" y="84" width="1152" height="552" rx="16" fill="#0A2F27" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
      <text x="640" y="56" textAnchor="middle" fontSize="15" fill={CY} style={label} opacity="0.9">
        OUTDOORS · NFL-SIZE FIELD
      </text>
      <rect x={X0 - 9} y={Y0 - 9} width={120 * S + 18} height={FH + 18} fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="18" />
      {stripes.map((i) => (
        <rect key={i} x={xAt(i * 10)} y={Y0} width={10 * S} height={FH} fill={i % 2 === 0 ? "#0B4236" : "#0E5242"} />
      ))}
      <rect x={xAt(0)} y={Y0} width={10 * S} height={FH} fill="url(#fzA)" className="mlh-zone" />
      <rect x={xAt(110)} y={Y0} width={10 * S} height={FH} fill="url(#fzN)" className="mlh-zone" />
      <rect x={xAt(0)} y={Y0} width={120 * S} height={FH} fill="none" stroke="#fff" strokeWidth="3" />
      {lines.map((yd) => (
        <line key={yd} x1={xAt(yd)} y1={Y0} x2={xAt(yd)} y2={Y0 + FH} stroke="rgba(255,255,255,0.7)" strokeWidth="2" />
      ))}
      {hashes.map((h) =>
        ticks.map((yd) => <line key={`${h}-${yd}`} x1={xAt(yd)} y1={Y0 + h - 4} x2={xAt(yd)} y2={Y0 + h + 4} stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" />)
      )}
      <line x1={xAt(10)} y1={Y0} x2={xAt(10)} y2={Y0 + FH} stroke={HOT} strokeWidth="5" />
      <line x1={xAt(110)} y1={Y0} x2={xAt(110)} y2={Y0 + FH} stroke={CY} strokeWidth="5" />
      <line x1={xAt(60)} y1={Y0} x2={xAt(60)} y2={Y0 + FH} stroke="#fff" strokeWidth="5" />
      <circle cx={xAt(60)} cy={Y0 + FH / 2} r="150" fill="url(#fglow)" />
      <circle cx={xAt(60)} cy={Y0 + FH / 2} r="64" fill="#1A1046" stroke={CY} strokeWidth="4" filter="url(#fgl)" />
      <text x={xAt(60)} y={Y0 + FH / 2 + 17} textAnchor="middle" fontSize="48" fontWeight={900} fill="#fff" textLength="84" lengthAdjust="spacingAndGlyphs">
        MLH
      </text>
      {nums.map((n) => {
        const mid = n.t === "50";
        return (
          <g key={n.yd}>
            <text x={xAt(n.yd)} y={Y0 + 62} textAnchor="middle" fontSize={mid ? 40 : 34} fontWeight={900} fill={mid ? "#fff" : "rgba(255,255,255,0.88)"}>
              {n.t}
            </text>
            <text x={xAt(n.yd)} y={Y0 + FH - 34} textAnchor="middle" fontSize={mid ? 40 : 34} fontWeight={900} fill={mid ? "#fff" : "rgba(255,255,255,0.88)"}>
              {n.t}
            </text>
          </g>
        );
      })}
      <text x={xAt(5)} y={Y0 + FH / 2} textAnchor="middle" fontSize="44" fill="#fff" fontWeight={900} transform={`rotate(-90 ${xAt(5)} ${Y0 + FH / 2})`} style={{ letterSpacing: "0.2em" }}>
        AHC
      </text>
      <text x={xAt(115)} y={Y0 + FH / 2} textAnchor="middle" fontSize="44" fill="#fff" fontWeight={900} transform={`rotate(90 ${xAt(115)} ${Y0 + FH / 2})`} style={{ letterSpacing: "0.2em" }}>
        NHC
      </text>
      <text x={xAt(5)} y={Y0 + 24} textAnchor="middle" fontSize="12" fill="#fff" style={label}>
        END ZONE
      </text>
      <text x={xAt(115)} y={Y0 + 24} textAnchor="middle" fontSize="12" fill="#fff" style={label}>
        END ZONE
      </text>
      {[xAt(0), xAt(120)].map((x) => (
        <g key={x} stroke="#FFD23F" fill="#FFD23F">
          <line x1={x} y1={Y0 + FH / 2 - post} x2={x} y2={Y0 + FH / 2 + post} strokeWidth="7" />
          <circle cx={x} cy={Y0 + FH / 2 - post} r="7" />
          <circle cx={x} cy={Y0 + FH / 2 + post} r="7" />
        </g>
      ))}
      <g stroke={DIM} strokeWidth="2" fill="none">
        <line x1={xAt(0)} y1="660" x2={xAt(120)} y2="660" />
        <line x1={xAt(0)} y1="652" x2={xAt(0)} y2="668" />
        <line x1={xAt(120)} y1="652" x2={xAt(120)} y2="668" />
        <line x1={xAt(10)} y1="690" x2={xAt(110)} y2="690" />
        <line x1={xAt(10)} y1="682" x2={xAt(10)} y2="698" />
        <line x1={xAt(110)} y1="682" x2={xAt(110)} y2="698" />
        <line x1="1270" y1={Y0} x2="1270" y2={Y0 + FH} />
        <line x1="1262" y1={Y0} x2="1278" y2={Y0} />
        <line x1="1262" y1={Y0 + FH} x2="1278" y2={Y0 + FH} />
      </g>
      <text x={xAt(60)} y="656" textAnchor="middle" fontSize="14" fill={MUT} style={label} dy="-6">
        120 YD (360 FT) TOTAL LENGTH
      </text>
      <text x={xAt(60)} y="686" textAnchor="middle" fontSize="14" fill={CY} style={label} dy="-6">
        100-YD FIELD OF PLAY · 10-YD END ZONES
      </text>
      <text x="1296" y={Y0 + FH / 2} textAnchor="middle" fontSize="14" fill={MUT} transform={`rotate(90 1296 ${Y0 + FH / 2})`} style={label}>
        53⅓ YD (160 FT) WIDE
      </text>
    </svg>
  );
}

export default function App() {
  const theme = useGrokTheme();
  const FONT = theme.font.family;
  const MONO = theme.font.mono;

  const [tab, setTab] = useState<Tab>("home");
  const [teamFilter, setTeamFilter] = useState<ConfFilter>("all");
  const [stFilter, setStFilter] = useState<ConfFilter>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [scoreWeek, setScoreWeek] = useState<number>(LIVE_W);
  const [skedMode, setSkedMode] = useState<"week" | "team">("week");
  const [skedWeek, setSkedWeek] = useState<number>(Math.min(lastWeek(), THRU + 1));
  const [skedTeam, setSkedTeam] = useState<string>("sum");
  const [openBox, setOpenBox] = useState<string | null>(null);
  const [calcA, setCalcA] = useState("sum");
  const [calcB, setCalcB] = useState("sea");
  const [tallyA, setTallyA] = useState<Tally>(NO_TALLY);
  const [tallyB, setTallyB] = useState<Tally>(NO_TALLY);
  const [favs, setFavs] = useState<string[]>(() => readFavIds() ?? defaultFavIds());
  const [picking, setPicking] = useState(false);
  function saveFavs(next: string[]) {
    setFavs(next);
    try { localStorage.setItem(MLH_FAV_KEY, JSON.stringify(next)); } catch (e) { /* storage can be blocked on a home-screen app */ }
  }
  function isFav(id: string) {
    return favs.indexOf(id) >= 0;
  }
  function toggleFav(id: string) {
    if (!TEAM_BY_ID[id]) return;
    const i = favs.indexOf(id);
    saveFavs(i >= 0 ? favs.filter((x) => x !== id) : favs.concat(id));
  }
  const alertRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const w = window as unknown as { CleekNotify?: { card: (teams: { id: string; name: string }[], opts?: { fallback?: boolean }) => string; sync: (teams: { id: string; name: string }[]) => void } };
    const teams = favs.filter((id) => TEAM_BY_ID[id]).map((id) => ({ id, name: teamName(TEAM_BY_ID[id]) }));
    if (alertRef.current && w.CleekNotify) alertRef.current.innerHTML = w.CleekNotify.card(teams, { fallback: readFavIds() == null });
    if (w.CleekNotify) w.CleekNotify.sync(teams);
  }, [favs]);
  const focusId = favs[0] || "sum";
  const focus = TEAM_BY_ID[focusId];

  // the season runs itself: look at the clock every few seconds and redraw when a game starts or ends
  const [, setBeat] = useState(0);
  useEffect(() => {
    let next = 0;
    let seen = 0;
    let loaded = 0;
    let first = true;
    const look = (force: boolean) => {
      const now = Date.now();
      if (!force && now < next && now >= seen - 60000) {
        seen = now;
        return;
      }
      seen = now;
      next = settle(now);
      setBeat((n) => n + 1);
    };
    const load = () => {
      loaded = Date.now();
      loadPack().then((ok) => {
        if (!ok) return;
        look(true);
        if (!first) return;
        first = false;
        setScoreWeek((w) => (w === 1 ? LIVE_W : w));
        setSkedWeek((w) => (w === 1 ? Math.min(lastWeek(), THRU + 1) : w));
      });
    };
    const back = () => {
      if (document.visibilityState !== "visible") return;
      look(false);
      if (Math.abs(Date.now() - loaded) > 1800000) load();
    };
    look(true);
    load();
    const id = window.setInterval(() => look(false), 5000);
    document.addEventListener("visibilitychange", back);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", back);
    };
  }, []);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    try {
      if (rootRef.current) rootRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      const current = document.querySelector('.mlh-bottom .mlh-bnav[aria-current="page"]');
      if (current) current.scrollIntoView({ inline: "center", block: "nearest" });
    } catch (e) {
      /* scrolling is optional */
    }
  }, [tab, selected]);

  function go(next: Tab) {
    setTab(next);
  }
  function openTeam(id: string) {
    setSelected(id);
    setTab("teams");
  }

  const records = REC;

  function bump(side: Side, key: keyof Tally, delta: number) {
    const setter = side === "a" ? setTallyA : setTallyB;
    setter((prev) => {
      const next: Tally = { ...prev };
      next[key] = Math.max(0, prev[key] + delta);
      // one try per touchdown: kick it or go for it
      if (next.xp + next.conv > next.td) {
        if (delta > 0) return prev;
        if (next.xp > 0) next.xp -= 1;
        else next.conv -= 1;
      }
      return next;
    });
  }

  const totalA = tallyTotal(tallyA);
  const totalB = tallyTotal(tallyB);


  const options = (
    <Fragment>
      {DIVS.map((d) => (
        <optgroup key={`${d.conf}-${d.div}`} label={`${d.conf} ${d.div}`}>
          {divTeams(d.conf, d.div).map((t) => (
            <option key={t.id} value={t.id}>
              {teamName(t)}
            </option>
          ))}
        </optgroup>
      ))}
    </Fragment>
  );

  const selectStyle: CSSProperties = {
    width: "100%",
    padding: "12px 14px",
    borderRadius: 10,
    background: "#1E1352",
    color: INK,
    border: "1px solid rgba(214,200,255,0.3)",
    fontFamily: FONT,
    fontSize: 15,
    fontWeight: 700,
    colorScheme: "dark",
  };
  const inputStyle: CSSProperties = {
    width: "100%",
    padding: "12px 14px",
    borderRadius: 10,
    background: "#1E1352",
    color: INK,
    border: "1px solid rgba(214,200,255,0.3)",
    fontFamily: MONO,
    fontSize: 22,
    fontWeight: 800,
    colorScheme: "dark",
  };
  const panel: CSSProperties = {
    background: "linear-gradient(155deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.035) 100%)",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 24,
    padding: 20,
    backdropFilter: "blur(22px) saturate(150%)",
    WebkitBackdropFilter: "blur(22px) saturate(150%)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.16), 0 18px 48px rgba(12,4,40,0.32)",
  };
  const kicker: CSSProperties = {
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    color: "#C4B5FD",
  };
  const chip = (color: string, solid: boolean): CSSProperties => ({
    display: "inline-block",
    padding: "4px 11px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: solid ? "#160C38" : color,
    background: solid ? color : "rgba(255,255,255,0.06)",
    border: solid ? "1px solid transparent" : `1px solid ${color}`,
    boxShadow: solid ? "inset 0 1px 0 rgba(255,255,255,0.45), 0 4px 14px rgba(20,8,60,0.35)" : "none",
  });
  const btn = (color: string, fill: boolean): CSSProperties => ({
    padding: "12px 22px",
    borderRadius: 999,
    border: fill ? "1px solid rgba(255,255,255,0.3)" : `1px solid ${color}`,
    background: fill ? color : "rgba(255,255,255,0.06)",
    color: fill ? "#160C38" : color,
    fontWeight: 700,
    fontSize: 14,
    letterSpacing: "0.01em",
    boxShadow: fill ? "inset 0 1px 0 rgba(255,255,255,0.5), 0 10px 26px rgba(139,92,246,0.38)" : "inset 0 1px 0 rgba(255,255,255,0.1)",
    backdropFilter: "blur(12px)",
  });

  function head(k: string, title: string, right?: ReactNode) {
    return (
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 12, margin: "10px 0 18px" }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center", minWidth: 0 }}>
          <div className="mlh-zone" style={{ width: 14, height: 14, flexShrink: 0, borderRadius: 7, background: `radial-gradient(circle at 35% 30%, #FFFFFF 0%, ${CY} 38%, ${BL} 80%)`, boxShadow: `0 0 16px ${CY}, 0 0 34px ${BL}` }} />
          <div style={{ minWidth: 0 }}>
            <div style={kicker}>{k}</div>
            <h2 style={{ margin: "2px 0 0", fontSize: "clamp(26px, 4.2vw, 40px)", lineHeight: 1.06, fontWeight: 700, letterSpacing: "-0.025em", color: "#fff" }}>{title}</h2>
          </div>
        </div>
        {right}
      </div>
    );
  }

  function pills(value: ConfFilter, set: (v: ConfFilter) => void) {
    const opts: { v: ConfFilter; label: string; color: string }[] = [
      { v: "all", label: "All", color: "#fff" },
      { v: "AHC", label: "AHC", color: HOT },
      { v: "NHC", label: "NHC", color: CY },
    ];
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {opts.map((o) => (
          <button
            key={o.v}
            className="mlh-btn"
            onClick={() => set(o.v)}
            style={{
              padding: "9px 18px",
              borderRadius: 999,
              fontWeight: 900,
              fontSize: 13,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: value === o.v ? "#160C38" : o.color,
              background: value === o.v ? o.color : "rgba(255,255,255,0.04)",
              border: `1px solid ${o.color}`,
              boxShadow: value === o.v ? `0 0 18px ${o.color}88` : "none",
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    );
  }

  function tile(team: Team) {
    const named = team.nick !== null;
    const p = pal(team);
    const glow = named ? `${p.accent}8C` : "rgba(148,163,184,0.3)";
    const style = {
      "--glow": glow,
      position: "relative",
      overflow: "hidden",
      textAlign: "left",
      width: "100%",
      padding: 14,
      borderRadius: 22,
      color: p.ink,
      background: named
        ? `linear-gradient(150deg, ${p.secondary} 0%, ${p.primary} 62%, #0A0C10 100%)`
        : "repeating-linear-gradient(135deg, #0C1424 0 10px, #101B30 10px 20px)",
      border: team.home ? `2px solid ${p.accent}` : named ? `1px solid ${p.trim}66` : "1px dashed rgba(148,163,184,0.45)",
      boxShadow: team.home ? `inset 0 1px 0 rgba(255,255,255,0.28), 0 0 30px ${p.accent}66` : "inset 0 1px 0 rgba(255,255,255,0.2), 0 12px 28px rgba(10,4,40,0.45)",
      display: "flex",
      flexDirection: "column",
      gap: 8,
      alignItems: "flex-start",
    } as CSSProperties;
    return (
      <button key={team.id} className="mlh-tile" onClick={() => openTeam(team.id)} style={style} aria-label={`Open ${teamName(team)}`}>
        <div style={{ display: "flex", justifyContent: "space-between", width: "100%", alignItems: "flex-start" }}>
          <Badge team={team} size={72} />
          <span style={{ fontFamily: MONO, fontSize: 12, fontWeight: 800, letterSpacing: "0.14em", opacity: 0.8 }}>{team.code}</span>
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", opacity: named ? 0.85 : 0.6 }}>{team.city}</div>
        {named ? (
          <div style={{ fontSize: 20, lineHeight: 1.05, fontWeight: 760, letterSpacing: "-0.015em" }}>{team.nick}</div>
        ) : (
          <div>
            <span style={chip("#94A3B8", false)}>Coming soon</span>
            <div style={{ fontSize: 12, marginTop: 6, color: DIM, fontWeight: 700 }}>Nickname TBD</div>
          </div>
        )}
        {team.home ? <span style={{ ...chip(MO_CY, true), marginTop: 2 }}>Home team</span> : null}
      </button>
    );
  }

  function divisionCard(conf: Conf, div: Div) {
    const list = divTeams(conf, div);
    const tbd = list.filter((t) => t.nick === null).length;
    const color = conf === "AHC" ? HOT : CY;
    return (
      <div key={`${conf}-${div}`} style={{ ...panel, padding: 16, borderTop: `3px solid ${color}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          <div style={{ fontSize: 22, fontWeight: 760, letterSpacing: "-0.015em", color: "#fff" }}>
            <span style={{ color }}>{conf}</span> {div}
          </div>
          {tbd === 0 ? <span style={chip(GRN, true)}>Complete</span> : <span style={chip(AMB, false)}>{tbd} TBD</span>}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(128px, 1fr))", gap: 12 }}>{list.map((t) => tile(t))}</div>
      </div>
    );
  }

  function confBanner(conf: Conf) {
    const color = conf === "AHC" ? HOT : CY;
    const named = TEAMS.filter((t) => t.conf === conf && t.nick !== null).length;
    return (
      <div
        style={{
          position: "relative",
          overflow: "hidden",
          borderRadius: 26,
          padding: "20px 24px",
          background: conf === "AHC" ? "linear-gradient(120deg, rgba(255,95,162,0.85) 0%, rgba(139,61,255,0.6) 55%, rgba(40,16,96,0.45) 100%)" : "linear-gradient(120deg, rgba(94,234,212,0.8) 0%, rgba(75,91,255,0.6) 55%, rgba(27,26,94,0.45) 100%)",
          backdropFilter: "blur(18px)",
          WebkitBackdropFilter: "blur(18px)",
          border: `1px solid ${color}`,
          boxShadow: `0 0 28px ${color}44`,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div className="mlh-sweep" />
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ fontSize: "clamp(44px, 8vw, 72px)", fontWeight: 900, lineHeight: 0.9, color: "#fff", textShadow: `0 0 24px ${color}` }}>{conf}</div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase", color: "#fff" }}>{CONF_NAME[conf]}</div>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.75)", fontWeight: 700 }}>East · North · South · West</div>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontFamily: MONO, fontSize: 34, fontWeight: 900, color: "#fff" }}>{named}/16</div>
          <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.16em", color: "rgba(255,255,255,0.8)" }}>TEAMS NAMED</div>
        </div>
      </div>
    );
  }

  function teamPanel(id: string) {
    const t = TEAM_BY_ID[id];
    if (!t) return null;
    const rec = records[t.id];
    const p = pal(t);
    const color = p.accent;
    const rivals = divTeams(t.conf, t.div).filter((x) => x.id !== t.id);
    const facts: { k: string; v: string; tbd?: boolean }[] = [
      { k: "Conference", v: `${t.conf} · ${CONF_NAME[t.conf]}` },
      { k: "Division", v: `${t.conf} ${t.div}` },
      { k: "City", v: t.place ? `${t.city}, ${t.place}` : t.city },
      { k: "Nickname", v: t.nick ? t.nick : "TBD", tbd: t.nick === null },
      { k: "Home stadium", v: "Outdoors · name TBD", tbd: true },
      { k: "Head coach", v: "TBD", tbd: true },
      { k: "Roster", v: "106 players · 96 active · 32 practice" },
      { k: "Official colors", v: pal(t).label },
      { k: "2027 record", v: `${rec.w}–${rec.l} · PF ${rec.pf} · PA ${rec.pa}` },
      { k: "Div · Conf · Streak", v: `${rec.dv} · ${rec.cf} · ${rec.strk || "—"}` },
    ];
    return (
      <div className="mlh-fade" style={{ ...panel, borderColor: color, background: `linear-gradient(180deg, ${p.primary}CC, #1A1046 55%)`, boxShadow: `0 0 34px ${color}33`, marginBottom: 24, position: "relative", overflow: "hidden" }}>
        <div className="mlh-sweep" />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 22, alignItems: "center", marginBottom: 18 }}>
          <div className="mlh-float">
            <Badge team={t} size={120} />
          </div>
          <div style={{ flex: "1 1 260px", minWidth: 0 }}>
            <div style={{ ...kicker, color }}>{t.conf} · {t.div}{t.home ? " · Home team" : ""}</div>
            <div style={{ fontSize: "clamp(30px, 6vw, 56px)", fontWeight: 760, letterSpacing: "-0.015em", lineHeight: 0.98, color: "#fff" }}>{teamName(t)}</div>
            {t.note ? <div style={{ marginTop: 8, color: MUT, fontWeight: 600 }}>{t.note}</div> : null}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button className="mlh-btn" type="button" aria-pressed={isFav(t.id)} onClick={() => toggleFav(t.id)} style={{ ...btn(color, isFav(t.id)), minHeight: 44 }}>{isFav(t.id) ? "★ My team" : "☆ Add to my teams"}</button>
            <button className="mlh-btn" type="button" onClick={() => setSelected(null)} style={{ ...btn(color, false), minHeight: 44 }}>
              Close
            </button>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, marginBottom: 20 }}>
          {facts.map((f) => (
            <div key={f.k} style={{ background: "rgba(255,255,255,0.035)", border: `1px solid ${LINE}`, borderRadius: 12, padding: "10px 14px" }}>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.16em", textTransform: "uppercase", color: DIM }}>{f.k}</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: f.tbd ? AMB : "#fff", marginTop: 2 }}>{f.v}</div>
              {f.k === "Official colors" ? <Swatches p={p} /> : null}
            </div>
          ))}
        </div>
        <div style={{ ...kicker, marginBottom: 10, color: p.accent }}>Division rivals · each played twice</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
          {rivals.map((r) => (
            <button
              key={r.id}
              className="mlh-btn mlh-card"
              onClick={() => setSelected(r.id)}
              style={{ display: "flex", alignItems: "center", gap: 12, padding: 10, borderRadius: 14, background: "rgba(255,255,255,0.04)", border: `1px solid ${LINE}`, color: "#fff", textAlign: "left" }}
            >
              <Badge team={r} size={40} />
              <span style={{ fontWeight: 800, fontSize: 15 }}>{teamName(r)}</span>
            </button>
          ))}
        </div>
        {teamSked(t.id, (x: string) => setSelected(x))}
        <div style={{ marginTop: 14, fontSize: 12, color: DIM, fontWeight: 600 }}>Rivalry history is TBD. City codes are design placeholders, not canon. Hex values interpret the locked color names; white in a scheme is used as trim only.</div>
      </div>
    );
  }

  function standingsTable(conf: Conf, div: Div) {
    const list = divTeams(conf, div).slice();
    list.sort((x, y) => records[x.id].rk - records[y.id].rk);
    const color = conf === "AHC" ? HOT : CY;
    const cols = "30px minmax(170px, 1fr) 46px 46px 54px 54px 60px 54px 54px 50px 84px";
    const hcell: CSSProperties = { fontSize: 11, fontWeight: 800, letterSpacing: "0.14em", color: DIM, textAlign: "right" };
    return (
      <div key={`${conf}-${div}`} style={{ ...panel, padding: 0, overflow: "hidden", marginBottom: 20 }}>
        <div style={{ padding: "12px 18px", background: conf === "AHC" ? "linear-gradient(100deg, rgba(255,95,162,0.35), rgba(255,95,162,0.04))" : "linear-gradient(100deg, rgba(110,231,249,0.32), rgba(110,231,249,0.04))", borderBottom: `1px solid ${color}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 22, fontWeight: 760, letterSpacing: "-0.015em", color: "#fff" }}>
            <span style={{ color }}>{conf}</span> {div}
          </div>
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.16em", color: MUT }}>DIVISION</span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <div style={{ minWidth: 860, padding: "6px 8px 10px" }}>
            <div style={{ display: "grid", gridTemplateColumns: cols, gap: 6, padding: "8px 10px", alignItems: "center" }}>
              <div style={hcell}>#</div>
              <div style={{ ...hcell, textAlign: "left" }}>TEAM</div>
              <div style={hcell}>W</div>
              <div style={hcell}>L</div>
              <div style={hcell}>PF</div>
              <div style={hcell}>PA</div>
              <div style={hcell}>DIFF</div>
              <div style={hcell}>DIV</div>
              <div style={hcell}>CONF</div>
              <div style={hcell}>STRK</div>
              <div style={hcell}>FORM</div>
            </div>
            {list.map((t, i) => {
              const r = records[t.id];
              const diff = r.pf - r.pa;
              const leader = i === 0 && r.w + r.l > 0;
              const num: CSSProperties = { fontFamily: MONO, fontWeight: 800, fontSize: 16, textAlign: "right", color: "#fff" };
              return (
                <div
                  key={t.id}
                  className="mlh-row"
                  onClick={() => openTeam(t.id)}
                  style={{
                    display: "grid",
                    gridTemplateColumns: cols,
                    gap: 6,
                    alignItems: "center",
                    padding: "10px 10px",
                    borderRadius: 12,
                    marginTop: 4,
                    cursor: "pointer",
                    background: leader ? "linear-gradient(90deg, rgba(110,231,249,0.22), rgba(110,231,249,0.03))" : "rgba(255,255,255,0.03)",
                    borderLeft: leader ? `4px solid ${CY}` : "4px solid transparent",
                    boxShadow: leader ? "0 0 20px rgba(110,231,249,0.18)" : "none",
                  }}
                >
                  <div style={{ fontFamily: MONO, fontWeight: 900, fontSize: 18, color: leader ? CY : DIM, textAlign: "right" }}>{i + 1}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                    <Badge team={t} size={30} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: 15, color: t.nick ? "#fff" : MUT, textTransform: "uppercase" }}>
                        {isFav(t.id) ? <span style={{ color: CY }} aria-label="My team">★ </span> : null}{t.city} {t.nick ? <span style={{ fontWeight: 600 }}>{t.nick}</span> : <span style={{ color: AMB }}>TBD</span>}
                      </div>
                      {leader ? <span style={chip(CY, true)}>Leader</span> : t.home ? <span style={chip(CY, false)}>Home</span> : null}
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <span style={{ display: "inline-block", minWidth: 34, textAlign: "center", padding: "3px 8px", borderRadius: 8, fontFamily: MONO, fontWeight: 900, color: r.w > 0 ? "#160C38" : MUT, background: r.w > 0 ? GRN : "rgba(255,255,255,0.06)" }}>{r.w}</span>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <span style={{ display: "inline-block", minWidth: 34, textAlign: "center", padding: "3px 8px", borderRadius: 8, fontFamily: MONO, fontWeight: 900, color: r.l > 0 ? "#fff" : MUT, background: r.l > 0 ? HOT : "rgba(255,255,255,0.06)" }}>{r.l}</span>
                  </div>
                  <div style={num}>{r.pf}</div>
                  <div style={num}>{r.pa}</div>
                  <div style={{ ...num, color: diff > 0 ? GRN : diff < 0 ? HOT : MUT }}>{signed(diff)}</div>
                  <div style={{ ...num, fontSize: 14 }}>{r.dv}</div>
                  <div style={{ ...num, fontSize: 14 }}>{r.cf}</div>
                  <div style={{ ...num, fontSize: 14, color: r.strk.startsWith("W") ? GRN : r.strk.startsWith("L") ? HOT : MUT }}>{r.strk || "—"}</div>
                  <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                    {r.form.slice(-5).map((f, k) => (
                      <span key={k} style={{ width: 20, height: 20, borderRadius: 6, fontSize: 11, fontWeight: 900, display: "grid", placeItems: "center", color: f === "W" ? "#160C38" : "#fff", background: f === "W" ? GRN : HOT }}>
                        {f}
                      </span>
                    ))}
                    {r.form.length === 0 ? <span style={{ fontSize: 12, color: DIM, fontWeight: 700 }}>—</span> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  function tallyControls(side: Side, color: string) {
    const tally = side === "a" ? tallyA : tallyB;
    const items: { key: keyof Tally; label: string; name: string; hot: boolean }[] = [
      { key: "td", label: "+TD 14", name: "Touchdowns", hot: true },
      { key: "xp", label: "+KICK 2", name: "Extra points", hot: false },
      { key: "conv", label: "+CONV 4", name: "Conversions", hot: false },
      { key: "fg", label: "+FG 6", name: "Field goals", hot: false },
      { key: "s4", label: "+SAFETY 4", name: "4-pt safeties", hot: false },
      { key: "s2", label: "+SAFETY 2", name: "Safeties on a try", hot: false },
    ];
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {items.map((it) => {
          const blocked = (it.key === "xp" || it.key === "conv") && tally.xp + tally.conv >= tally.td;
          return (
            <div key={it.key} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button className="mlh-btn" disabled={blocked} onClick={() => bump(side, it.key, 1)} style={{ ...btn(it.hot ? HOT : color, true), flex: 1, padding: "12px 10px" }}>
                {it.label}
              </button>
              <div style={{ minWidth: 92, textAlign: "center" }}>
                <div style={{ fontFamily: MONO, fontWeight: 900, fontSize: 22, color: "#fff" }}>×{tally[it.key]}</div>
                <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", color: DIM, textTransform: "uppercase" }}>{it.name}</div>
              </div>
              <button className="mlh-btn" disabled={tally[it.key] === 0} onClick={() => bump(side, it.key, -1)} aria-label={`Remove one ${it.name}`} style={{ ...btn("#94A3B8", false), padding: "12px 16px" }}>
                −
              </button>
            </div>
          );
        })}
      </div>
    );
  }

  function ledPanel(side: Side) {
    const id = side === "a" ? calcA : calcB;
    const total = side === "a" ? totalA : totalB;
    const other = side === "a" ? totalB : totalA;
    const team = TEAM_BY_ID[id];
    const p = team ? pal(team) : null;
    const color = p ? p.accent : side === "a" ? CY : AMB;
    const ghost = "8".repeat(Math.max(3, String(total).length));
    const leading = total > other;
    return (
      <div style={{ flex: "1 1 340px", minWidth: 0, ...panel, background: p ? `linear-gradient(180deg, ${p.primary}, #170D3D)` : "linear-gradient(180deg, #22155A, #170D3D)", border: `1px solid ${color}55`, boxShadow: leading ? `0 0 34px ${color}44` : "none", transition: "box-shadow 0.3s ease" }}>
        <select value={id} onChange={(e: ChangeEvent<HTMLSelectElement>) => (side === "a" ? setCalcA(e.target.value) : setCalcB(e.target.value))} style={selectStyle} aria-label={side === "a" ? "Team A" : "Team B"}>
          {options}
        </select>
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 14 }}>
          {team ? <Badge team={team} size={56} /> : null}
          <div style={{ fontSize: 22, fontWeight: 760, letterSpacing: "-0.015em", color: "#fff", minWidth: 0 }}>{team ? teamName(team) : "Choose a team"}</div>
        </div>
        <div style={{ margin: "14px 0", padding: "10px 16px", borderRadius: 14, background: "rgba(16,8,44,0.62)", border: `1px solid ${color}44`, boxShadow: "inset 0 0 30px rgba(0,0,0,0.9)", textAlign: "right", position: "relative", overflow: "hidden", backgroundImage: "radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1.5px)", backgroundSize: "5px 5px" }}>
          <div style={{ position: "relative", display: "inline-block", fontFamily: MONO, fontWeight: 900, fontSize: "clamp(70px, 14vw, 128px)", lineHeight: 1.05, letterSpacing: "0.06em" }}>
            <span style={{ color, opacity: 0.09 }}>{ghost}</span>
            <span key={total} className="mlh-pop" style={{ position: "absolute", right: 0, top: 0, color, textShadow: `0 0 12px ${color}, 0 0 34px ${color}aa` }}>
              <CountUp value={total} />
            </span>
          </div>
        </div>
        {tallyControls(side, color)}
      </div>
    );
  }

  function lineScore(g: Result) {
    const hasOT = g.ot > 0;
    const cols = `64px repeat(${hasOT ? 5 : 4}, minmax(34px, 1fr)) 56px`;
    const rows: { t: Team; q: number[]; ot: number; s: number }[] = [
      { t: TEAM_BY_ID[g.a], q: g.aq, ot: g.aot, s: g.as },
      { t: TEAM_BY_ID[g.h], q: g.hq, ot: g.hot, s: g.hs },
    ];
    const hc: CSSProperties = { fontSize: 10, fontWeight: 800, letterSpacing: "0.14em", color: DIM, textAlign: "right" };
    return (
      <div style={{ overflowX: "auto", marginTop: 12 }}>
        <div style={{ minWidth: 300, background: "rgba(16,8,44,0.62)", border: `1px solid ${LINE}`, borderRadius: 12, padding: "8px 12px", boxShadow: "inset 0 0 24px rgba(0,0,0,0.8)" }}>
          <div style={{ display: "grid", gridTemplateColumns: cols, gap: 6 }}>
            <div style={{ ...hc, textAlign: "left" }}>TEAM</div>
            {["Q1", "Q2", "Q3", "Q4"].map((q) => (
              <div key={q} style={hc}>{q}</div>
            ))}
            {hasOT ? <div style={{ ...hc, color: AMB }}>{otLabel(g.ot)}</div> : null}
            <div style={hc}>T</div>
          </div>
          {rows.map((r) => (
            <div key={r.t.id} style={{ display: "grid", gridTemplateColumns: cols, gap: 6, marginTop: 4, alignItems: "center" }}>
              <div style={{ fontFamily: MONO, fontWeight: 900, fontSize: 13, color: CY }}>{r.t.code}</div>
              {r.q.map((v, i) => (
                <div key={i} style={{ fontFamily: MONO, fontWeight: 700, fontSize: 14, textAlign: "right", color: INK }}>{v}</div>
              ))}
              {hasOT ? <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 14, textAlign: "right", color: AMB }}>{r.ot}</div> : null}
              <div style={{ fontFamily: MONO, fontWeight: 900, fontSize: 15, textAlign: "right", color: "#fff" }}>{r.s}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  function moraineSummary(g: Result) {
    const log = moraineLog(g);
    if (!log) return null;
    return (
      <div className="mlh-fade" style={{ marginTop: 14 }}>
        <div style={{ ...kicker, color: MO_CY, marginBottom: 8 }}>Top scorers</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
          {log.top.slice(0, 4).map((p) => (
            <div key={p.n} style={{ background: "rgba(20,10,52,0.8)", border: `1px solid ${MO_GUN}`, borderRadius: 12, padding: "8px 14px" }}>
              <div style={{ fontFamily: MONO, fontSize: 24, fontWeight: 900, color: MO_CY, textShadow: `0 0 10px ${MO_CY}` }}>{p.p}</div>
              <div style={{ fontSize: 13, fontWeight: 800, color: "#fff" }}>{`#${p.num} ${p.n}`}</div>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.14em", color: MUT }}>{`${p.pos} · PTS`}</div>
            </div>
          ))}
        </div>
        <div style={{ ...kicker, color: MO_CY, marginBottom: 6 }}>Scoring summary</div>
        <div>
          {log.ev.map((e, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "40px 48px 1fr 72px", gap: 8, alignItems: "center", padding: "7px 4px", borderBottom: `1px solid ${LINE}` }}>
              <span style={{ fontFamily: MONO, fontSize: 12, fontWeight: 800, color: DIM }}>{e.q}</span>
              <span style={{ fontFamily: MONO, fontSize: 12, color: DIM }}>{e.c}</span>
              <span style={{ fontSize: 13, fontWeight: e.m ? 800 : 600, color: e.m ? "#fff" : MUT }}>{e.t}</span>
              <span style={{ fontFamily: MONO, fontSize: 13, fontWeight: 900, textAlign: "right", color: e.m ? MO_CY : MO_RST }}>{`${e.sm}–${e.so}`}</span>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 11, color: DIM, fontWeight: 600, marginTop: 6 }}>Running score lists the Moraine first. Player names are fictional and stay fixed all season.</div>
      </div>
    );
  }

  function slateRow(g: SGame) {
    const A = TEAM_BY_ID[g.a];
    const H = TEAM_BY_ID[g.h];
    const r = resultFor(g.w, g.h, g.a);
    const aWin = r ? r.as > r.hs : false;
    const mine = isFav(g.h) || isFav(g.a);
    const sb = SLOT_BADGE[g.slot];
    const line = (t: Team, win: boolean, sc: number | null) => (
      <button className="mlh-btn" onClick={() => openTeam(t.id)} style={{ display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", color: r && !win ? MUT : "#fff", padding: 0, textAlign: "left", width: "100%" }}>
        <Badge team={t} size={28} />
        <span style={{ fontWeight: 800, fontSize: 14, flex: 1, minWidth: 0 }}>{teamName(t)}</span>
        {sc !== null ? <span style={{ fontFamily: MONO, fontWeight: 900, fontSize: 18, color: win ? GRN : DIM }}>{sc}</span> : null}
      </button>
    );
    return (
      <div key={`${g.w}-${g.h}-${g.a}`} className="mlh-card" style={{ ...panel, padding: "12px 14px", borderLeft: `4px solid ${mine ? MO_CY : r ? GRN : "rgba(214,200,255,0.3)"}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.14em", color: DIM }}>{`${mine ? "★ " : ""}${g.w > 24 ? wkName(g.w).toUpperCase() : `WK ${g.w}`} · ${gDay(g).toUpperCase()} ${gDate(g).toUpperCase()} · ${A.code} ${g.w === 28 ? "VS" : "AT"} ${H.code}`}</span>
          {r ? <span style={chip(GRN, true)}>{r.ot ? `Final/${otLabel(r.ot)}` : "Final"}</span> : <span style={chip(Date.now() >= g.ms ? AMB : CY, false)}>{Date.now() >= g.ms ? "In progress" : "Upcoming"}</span>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
          <span style={{ fontFamily: MONO, fontSize: 12.5, fontWeight: 800, color: "#fff" }}>{kickText(g)}</span>
          {sb ? <span style={chip(sb.c, false)}>{sb.label}</span> : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {line(A, r ? aWin : false, r ? r.as : null)}
          {line(H, r ? !aWin : false, r ? r.hs : null)}
        </div>
      </div>
    );
  }

  function byesRow(w: number) {
    if (w > 24) return null;
    const playing = new Set<string>();
    SCHEDULE.forEach((g) => {
      if (g.w === w) {
        playing.add(g.h);
        playing.add(g.a);
      }
    });
    const off = TEAMS.filter((t) => !playing.has(t.id));
    if (off.length === 0) return null;
    return (
      <div style={{ ...panel, marginTop: 14, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
        <span style={chip(AMB, false)}>{`On bye · ${off.length}`}</span>
        {off.map((t) => (
          <button key={t.id} className="mlh-btn" onClick={() => openTeam(t.id)} style={{ display: "flex", gap: 6, alignItems: "center", background: "transparent", border: "none", color: "#fff", padding: 0 }}>
            <Badge team={t} size={24} />
            <span style={{ fontWeight: 800, fontSize: 13 }}>{teamName(t)}</span>
          </button>
        ))}
      </div>
    );
  }

  function weekPicker(value: number, set: (n: number) => void) {
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <button className="mlh-btn" disabled={value <= 1} onClick={() => set(value - 1)} style={{ ...btn(CY, false), padding: "10px 14px" }} aria-label="Previous week">‹</button>
        <select value={String(value)} onChange={(e: ChangeEvent<HTMLSelectElement>) => set(Number(e.target.value))} style={{ ...selectStyle, width: "auto", minWidth: 200 }} aria-label="Week">
          {Array.from({ length: lastWeek() }, (_, i) => i + 1).map((w) => (
            <option key={w} value={String(w)}>{`${wkName(w)} · ${wkRange(w)}${SIMMED.includes(w) ? " · Final" : ""}`}</option>
          ))}
        </select>
        <button className="mlh-btn" disabled={value >= lastWeek()} onClick={() => set(value + 1)} style={{ ...btn(CY, false), padding: "10px 14px" }} aria-label="Next week">›</button>
      </div>
    );
  }

  function teamSked(id: string, pick: (x: string) => void) {
    const t = TEAM_BY_ID[id];
    const rows = teamWeeks(id);
    const cols = "48px 96px 34px 1fr 168px 110px";
    return (
      <div style={{ marginTop: 22 }}>
        <div style={{ ...kicker, marginBottom: 8 }}>{`${teamName(t)} · 2027 schedule`}</div>
        <div style={{ overflowX: "auto" }}>
          <div style={{ minWidth: 700 }}>
            {rows.map((row) => {
              const g = row.g;
              if (!g) {
                return (
                  <div key={row.w} style={{ display: "grid", gridTemplateColumns: cols, gap: 10, alignItems: "center", padding: "8px 10px", borderBottom: `1px solid ${LINE}`, opacity: 0.55 }}>
                    <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 13, color: CY }}>{`W${row.w}`}</div>
                    <div style={{ fontWeight: 700, fontSize: 13, color: INK }}>{wkDate(row.w)}</div>
                    <div />
                    <div style={{ fontWeight: 800, fontSize: 14, letterSpacing: "0.14em", color: MUT }}>BYE</div>
                    <div />
                    <div />
                  </div>
                );
              }
              const home = g.h === id;
              const opp = TEAM_BY_ID[home ? g.a : g.h];
              const r = resultFor(row.w, g.h, g.a);
              let res: ReactNode = <span style={{ color: DIM, fontWeight: 700, fontSize: 13 }}>—</span>;
              if (r) {
                const my = home ? r.hs : r.as;
                const th = home ? r.as : r.hs;
                const won = my > th;
                res = <span style={{ fontFamily: MONO, fontWeight: 900, fontSize: 13, color: won ? GRN : HOT }}>{`${won ? "W" : "L"} ${my}–${th}${r.ot ? " " + otLabel(r.ot) : ""}`}</span>;
              }
              return (
                <div key={`${row.w}-${g.h}-${g.a}`} style={{ display: "grid", gridTemplateColumns: cols, gap: 10, alignItems: "center", padding: "8px 10px", borderBottom: `1px solid ${LINE}` }}>
                  <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 13, color: CY }}>{wkTag(row.w)}</div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: INK }}>{`${gDay(g)} ${gDate(g)}`}</div>
                  <div style={{ fontFamily: MONO, fontWeight: 900, fontSize: 13, color: home ? CY : AMB }}>{home || row.w === 28 ? "vs" : "@"}</div>
                  <button className="mlh-btn" onClick={() => pick(opp.id)} style={{ display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", color: "#fff", textAlign: "left", padding: 0, minWidth: 0 }}>
                    <Badge team={opp} size={26} />
                    <span style={{ fontWeight: 800, fontSize: 14 }}>{teamName(opp)}</span>
                  </button>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 12, color: "#fff" }}>{kickText(g)}</div>
                    {SLOT_BADGE[g.slot] ? <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: SLOT_BADGE[g.slot].c, marginTop: 2 }}>{SLOT_BADGE[g.slot].label}</div> : null}
                  </div>
                  <div style={{ textAlign: "right" }}>{res}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  function gameCard(g: Result) {
    const A = TEAM_BY_ID[g.a];
    const B = TEAM_BY_ID[g.h];
    const aWin = g.as > g.hs;
    const key = `${g.w}-${g.h}-${g.a}`;
    const isM = g.h === "sum" || g.a === "sum";
    const mine = isFav(g.h) || isFav(g.a);
    const sg = SCHEDULE.find((s) => s.w === g.w && s.h === g.h && s.a === g.a);
    const side = (t: Team, score: number, win: boolean, right: boolean) => (
      <div style={{ flex: "1 1 200px", display: "flex", alignItems: "center", gap: 12, flexDirection: right ? "row-reverse" : "row", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexDirection: right ? "row-reverse" : "row", minWidth: 0 }}>
          <Badge team={t} size={44} />
          <div style={{ fontWeight: 760, letterSpacing: "-0.015em", color: win ? "#fff" : MUT, textAlign: right ? "right" : "left" }}>{teamName(t)}</div>
        </div>
        <div style={{ fontFamily: MONO, fontWeight: 900, fontSize: 40, color: win ? pal(t).accent : DIM, textShadow: win ? `0 0 16px ${pal(t).accent}` : "none" }}>{score}</div>
      </div>
    );
    return (
      <div key={key} className="mlh-fade" style={{ ...panel, padding: "14px 18px", marginBottom: 12, border: mine ? `1px solid ${MO_CY}` : `1px solid ${LINE}`, boxShadow: mine ? `0 0 26px ${MO_CY}33` : "none" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 16 }}>
          {side(A, g.as, aWin, false)}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
            <span style={chip(GRN, true)}>{g.ot ? `Final/${otLabel(g.ot)}` : "Final"}</span>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.14em", color: DIM }}>{g.w === 28 ? "NEUTRAL SITE" : `AT ${B.code}`}</span>
            {sg ? <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", color: DIM, textAlign: "center" }}>{`${gDay(sg).toUpperCase()} ${gDate(sg).toUpperCase()} · ${fmt12(sg.et)} ET`}</span> : null}
            {sg && SLOT_BADGE[sg.slot] ? <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: SLOT_BADGE[sg.slot].c }}>{SLOT_BADGE[sg.slot].label}</span> : null}
          </div>
          {side(B, g.hs, !aWin, true)}
        </div>
        {lineScore(g)}
        {isM && moraineLog(g) ? (
          <div style={{ marginTop: 10 }}>
            <button className="mlh-btn" onClick={() => setOpenBox(openBox === key ? null : key)} style={{ ...btn(MO_CY, openBox !== key), padding: "9px 16px", fontSize: 12 }}>{openBox === key ? "Hide scoring summary" : "Moraine scoring summary"}</button>
            {openBox === key ? moraineSummary(g) : null}
          </div>
        ) : null}
      </div>
    );
  }

  // the newest week with a final in it, all of it or part of it
  const started = RESULTS.length > 0;
  const lwAll = SCHEDULE.filter((g) => g.w === LIVE_W).length;
  const lwRes = started ? RESULTS.filter((r) => r.w === LIVE_W) : [];
  const lwDone = started && lwRes.length === lwAll;
  const scoresLabel = started ? `${wkName(LIVE_W)} scores` : "Week 1 slate";
  const nextUp = SCHEDULE.filter((s) => s.ms > Date.now() && (s.h === focusId || s.a === focusId)).slice().sort(byKick).slice(0, 1);

  const tickerItems: { key: string; text: string; strong: boolean; ca?: string; cb?: string; ta?: Team; tb?: Team }[] =
    started
      ? [
          ...lwRes
            .slice()
            .sort((x, y) => (isFav(y.h) || isFav(y.a) ? 1 : 0) - (isFav(x.h) || isFav(x.a) ? 1 : 0))
            .map((g) => ({
              key: `${g.w}-${g.h}-${g.a}`,
              text: `${TEAM_BY_ID[g.a].city} ${g.as}${g.w === 28 ? "," : " @"} ${TEAM_BY_ID[g.h].city} ${g.hs}${g.ot ? " · " + otLabel(g.ot) : ""}`,
              strong: true,
              ta: TEAM_BY_ID[g.a],
              tb: TEAM_BY_ID[g.h],
            })),
          ...nextUp.map((s) => ({
            key: `next-${s.w}-${s.h}-${s.a}`,
            text: focusId === "sum"
              ? `${wkName(s.w)} · ${gDay(s)} ${gDate(s)}, ${sbTime(s)} CRT / ${fmt12(s.et)} ET: ${s.h === "sum" || s.w === 28 ? `Moraine vs ${TEAM_BY_ID[s.h === "sum" ? s.a : s.h].nick}` : `Moraine at ${TEAM_BY_ID[s.h].nick}`}`
              : `${wkName(s.w)} · ${gDay(s)} ${gDate(s)}, ${kickText(s)}: ${s.h === focusId || s.w === 28 ? `${focusNick} vs ${TEAM_BY_ID[s.h === focusId ? s.a : s.h].nick}` : `${focusNick} at ${TEAM_BY_ID[s.h].nick || TEAM_BY_ID[s.h].city}`}`,
            strong: false,
            ta: focus,
            tb: TEAM_BY_ID[s.h === focusId ? s.a : s.h],
          })),
        ]
      : [
          { key: "p1", text: kickoffLine(), strong: true, ca: MO_CY },
          { key: "p2", text: "34 games · 24 weeks", strong: false, ca: MO_CY },
          { key: "p3", text: "No ties · overtime decides", strong: false, ca: MO_RST },
          { key: "p4", text: "Touchdown 14 · kick it for 2 or go for 4", strong: false, ca: MO_CY },
          { key: "p5", text: `Week 1: Moraine at ${teamName(TEAM_BY_ID[M_OPENER.h])} · ${gDay(M_OPENER)}, ${gDate(M_OPENER)} · ${sbTime(M_OPENER)} CRT / ${fmt12(M_OPENER.et)} ET`, strong: false, ca: MO_CY, ta: TEAM_BY_ID["sum"], tb: TEAM_BY_ID[M_OPENER.h] },
          { key: "p6", text: `Home opener: Moraine vs ${teamName(TEAM_BY_ID[M_HOME_OPENER.a])} · ${gDay(M_HOME_OPENER)}, ${gDate(M_HOME_OPENER)} · ${sbTime(M_HOME_OPENER)} CRT`, strong: false, ca: MO_CY, ta: TEAM_BY_ID["sum"], tb: TEAM_BY_ID[M_HOME_OPENER.a] },
          { key: "p7", text: "Sunday Night Harrow · 8:20 PM ET every week", strong: false, ca: HOT },
          { key: "p8", text: "Founded 1935 · 2027 is the 93rd season", strong: false, ca: AMB },
          { key: "p9", text: "Giga Bowl XLVI · Sat, Sep 11, 2027 · prime time · kickoff TBD · venue TBD", strong: false, ca: AMB },
          { key: "p10", text: "Wild Card Sat, Aug 21 – Mon, Aug 23 · bracket is seeds only", strong: false, ca: HOT },
        ];

  const tabs: { id: Tab; label: string }[] = [
    { id: "home", label: "Home" },
    { id: "scores", label: "Scores" },
    { id: "standings", label: "Standings" },
    { id: "schedule", label: "Schedule" },
    { id: "playoffs", label: "Playoffs" },
    { id: "league", label: "League" },
    { id: "teams", label: "Teams" },
    { id: "scoreboard", label: "Scoreboard" },
    { id: "rules", label: "Rules" },
  ];

  const sum = TEAM_BY_ID["sum"];
  const sumRec = records["sum"];
  const mGames = RESULTS.filter((r) => r.h === "sum" || r.a === "sum");
  const mLast: Result | null = mGames.length > 0 ? mGames[mGames.length - 1] : null;
  const mHome = mLast ? mLast.h === "sum" : true;
  const mFor = mLast ? (mHome ? mLast.hs : mLast.as) : 0;
  const mAg = mLast ? (mHome ? mLast.as : mLast.hs) : 0;
  const mWon = mFor > mAg;
  const mOpp = mLast ? (mHome ? mLast.a : mLast.h) : M_OPENER.h === "sum" ? M_OPENER.a : M_OPENER.h;
  const mTop = (mLast && moraineLog(mLast)?.top[0]) || null;
  const blow = lwRes.length > 1 ? lwRes.slice().sort((x, y) => Math.abs(y.hs - y.as) - Math.abs(x.hs - x.as))[0] : null;
  const otCount = lwRes.filter((r) => r.ot > 0).length;
  const gb = CHAMP.all ? RESULTS.find((r) => r.w === 28) : undefined;
  const champText = gb
    ? `The ${teamName(TEAM_BY_ID[CHAMP.all as string])} are the 2027 Major League Harrow champions. They beat the ${teamName(TEAM_BY_ID[gb.h === CHAMP.all ? gb.a : gb.h])}, ${Math.max(gb.hs, gb.as)}–${Math.min(gb.hs, gb.as)}, in Giga Bowl XLVI and take home the Kowalczyk Trophy.`
    : "";
  const featuredText = champText ? champText : mLast
    ? `${lwDone ? (lwAll === 1 ? `${wkName(LIVE_W)} is final.` : `${wkName(LIVE_W)} is final across all ${lwAll} games.`) : `${lwRes.length} of ${lwAll} games in ${LIVE_W > 24 ? "the " : ""}${wkName(LIVE_W)} ${lwRes.length === 1 ? "is" : "are"} final.`} ${mTop ? `${mTop.n} led Summitbrook with ${mTop.p} points. ` : ""}${blow ? `Biggest margin so far: ${teamName(TEAM_BY_ID[blow.hs > blow.as ? blow.h : blow.a])} ${Math.max(blow.hs, blow.as)}, ${teamName(TEAM_BY_ID[blow.hs > blow.as ? blow.a : blow.h])} ${Math.min(blow.hs, blow.as)}.` : ""}${otCount > 0 ? ` ${otCount === 1 ? "One game" : `${otCount} games`} went to overtime.` : ""}`
    : `${kickoffLine()}. The Moraine open at the ${teamName(TEAM_BY_ID[M_OPENER.h])} that night at ${sbTime(M_OPENER)} Summitbrook time (${fmt12(M_OPENER.et)} ET), then host the ${teamName(TEAM_BY_ID[M_HOME_OPENER.a])} in the home opener, ${gDay(M_HOME_OPENER)} ${gDate(M_HOME_OPENER)} at ${sbTime(M_HOME_OPENER)}.`;
  const progress = Math.round((NAMED_COUNT / 32) * 100);

  const statStrip: { v: string; l: string; c: string }[] = [
    { v: "32", l: "Teams", c: MO_CY },
    { v: "11", l: "Players per side", c: MO_CY },
    { v: "34", l: "Games · 24 weeks", c: MO_CY },
    { v: "14", l: "Points for a TD", c: MO_RST },
    { v: "20", l: "Yards for a first down", c: MO_CY },
    { v: "0", l: "Ties allowed", c: MO_RST },
    { v: "1935", l: "Founded", c: AMB },
    { v: "93rd", l: "Season in 2027", c: AMB },
  ];

  function favStatus(id: string): string {
    const now = Date.now();
    const nxt = teamGames(id).find((g) => g.ms > now) || null;
    const rs = RESULTS.filter((r) => r.h === id || r.a === id);
    const last = rs.length > 0 ? rs[rs.length - 1] : null;
    if (nxt) {
      const home = nxt.h === id;
      const opp = TEAM_BY_ID[home ? nxt.a : nxt.h];
      const when = id === "sum" ? `${sbTime(nxt)} CRT · ${fmt12(nxt.et)} ET` : kickText(nxt);
      return `${nxt.w > 24 ? `${wkName(nxt.w)} · ` : ""}${home || nxt.w === 28 ? "vs" : "at"} ${teamName(opp)} · ${gDay(nxt)} ${gDate(nxt)} · ${when}`;
    }
    if (last) {
      const home = last.h === id;
      const mine = home ? last.hs : last.as;
      const oppS = home ? last.as : last.hs;
      const opp = TEAM_BY_ID[home ? last.a : last.h];
      return `${mine > oppS ? "W" : "L"} ${mine}–${oppS} ${home || last.w === 28 ? "vs" : "at"} ${teamName(opp)}${last.w > 24 ? ` · ${wkName(last.w)}` : ""}`;
    }
    const t = TEAM_BY_ID[id];
    return `${t.conf} ${t.div}`;
  }
  const focusNext = teamGames(focusId).find((g) => g.ms > Date.now()) || null;
  const focusResults = RESULTS.filter((r) => r.h === focusId || r.a === focusId);
  const focusLast = focusResults.length > 0 ? focusResults[focusResults.length - 1] : null;
  const focusNick = focus.nick || focus.city;
  const focusHomeLast = focusLast ? focusLast.h === focusId : false;
  const focusFor = focusLast ? (focusHomeLast ? focusLast.hs : focusLast.as) : 0;
  const focusAg = focusLast ? (focusHomeLast ? focusLast.as : focusLast.hs) : 0;
  const focusOpp = focusLast ? TEAM_BY_ID[focusHomeLast ? focusLast.a : focusLast.h] : focusNext ? TEAM_BY_ID[focusNext.h === focusId ? focusNext.a : focusNext.h] : null;
  const focusTitle = focusId === "sum"
    ? (mLast ? `Moraine ${mWon ? "top" : "fall to"} the ${TEAM_BY_ID[mOpp].nick}, ${mFor}–${mAg}` : "Season kicks off Sunday, March 7, 2027")
    : focusLast && focusOpp
      ? `${focusNick} ${focusFor > focusAg ? "top" : "fall to"} the ${focusOpp.nick || focusOpp.city}, ${focusFor}–${focusAg}`
      : focusNext && focusOpp
        ? `${focusNick} ${focusNext.h === focusId ? "vs" : "at"} ${teamName(focusOpp)}`
        : "Regular season complete";
  const focusBody = focusId === "sum"
    ? featuredText
    : focusLast
      ? `${wkName(focusLast.w)} is the latest result for the ${teamName(focus)}. The countdown follows the first team in My Teams.`
      : focusNext
        ? `${teamName(focus)} play ${focusNext.w > 24 ? `in the ${wkName(focusNext.w)}` : `Week ${focusNext.w}`} on ${gLong(focusNext)}, ${kickText(focusNext)}${SLOT_BADGE[focusNext.slot] ? " · " + SLOT_BADGE[focusNext.slot].label : ""}. The countdown follows the first team in My Teams. Each game goes final the night it's played.`
        : "The regular season is complete.";
  const focusChip = focusId === "sum"
    ? (mLast ? `${wkName(mLast.w)} · Final` : daysToKick() > 0 ? `${daysToKick()} days out` : "Kickoff")
    : focusLast
      ? `${wkName(focusLast.w)} · Final`
      : focusNext
        ? `${daysTo(focusNext.ms)} days out`
        : "Season complete";

  function myTeamsSection() {
    const tiles = favs.filter((id) => TEAM_BY_ID[id]);
    return (
      <section aria-label="My Teams" style={{ marginBottom: 22 }}>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
          <div>
            <div style={kicker}>On this device</div>
            <h2 style={{ margin: "2px 0 0", fontSize: "clamp(26px, 4vw, 36px)", fontWeight: 760, letterSpacing: "-0.02em", color: "#fff" }}>★ My Teams</h2>
          </div>
          <button className="mlh-btn" type="button" onClick={() => setPicking((v) => !v)} style={{ ...btn(CY, false), minHeight: 44 }}>{picking ? "Done" : "Add a team"}</button>
        </div>
        <div style={{ color: MUT, fontWeight: 600, marginBottom: 12, fontSize: 14 }}>Selected teams stay on this device. The first one owns the countdown and the featured card. Summitbrook Moraine starts selected.</div>
        <div ref={alertRef} />
        {tiles.length === 0 ? (
          <div style={{ ...panel, color: MUT, fontWeight: 600 }}>No teams selected. Add one and its next kickoff takes the countdown.</div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: 10 }}>
            {tiles.map((id, i) => {
              const t = TEAM_BY_ID[id];
              const p = pal(t);
              return (
                <div key={id} style={{ ...panel, padding: 12, display: "flex", alignItems: "center", gap: 10, borderLeft: `4px solid ${p.accent}`, minHeight: 76 }}>
                  <button className="mlh-btn" type="button" onClick={() => openTeam(id)} style={{ display: "flex", alignItems: "center", gap: 10, background: "transparent", border: "none", color: "#fff", padding: 0, textAlign: "left", flex: 1, minWidth: 0, minHeight: 44 }}>
                    <Badge team={t} size={44} />
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: "block", fontWeight: 800, fontSize: 16 }}>{teamName(t)}{i === 0 ? " · featured" : ""}</span>
                      <span style={{ display: "block", color: MUT, fontSize: 13, fontWeight: 600 }}>{favStatus(id)}</span>
                    </span>
                  </button>
                  <button className="mlh-btn" type="button" onClick={() => toggleFav(id)} aria-label={`Remove ${teamName(t)} from My Teams`} style={{ ...btn("#C4B5FD", false), minHeight: 44, padding: "10px 12px" }}>Remove</button>
                </div>
              );
            })}
          </div>
        )}
        {picking ? (
          <div style={{ marginTop: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 180px), 1fr))", gap: 8 }}>
              {TEAMS.map((t) => {
                const on = isFav(t.id);
                return (
                  <button key={t.id} className="mlh-btn" type="button" aria-pressed={on} onClick={() => toggleFav(t.id)} style={{ ...panel, padding: "10px 12px", display: "flex", alignItems: "center", gap: 8, color: "#fff", textAlign: "left", minHeight: 52, borderColor: on ? pal(t).accent : "rgba(255,255,255,0.12)" }}>
                    <Badge team={t} size={28} />
                    <span style={{ fontWeight: 800, fontSize: 13, minWidth: 0 }}>{on ? "★ " : ""}{teamName(t)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </section>
    );
  }

  const tabBody = (() => {
    if (tab === "home") {
      return (
        <div className="mlh-fade">
          {myTeamsSection()}
          <div style={{ position: "relative", overflow: "hidden", borderRadius: 34, padding: "clamp(18px, 3vw, 36px)", marginBottom: 30, background: "linear-gradient(150deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.04) 100%)", border: "1px solid rgba(255,255,255,0.14)", backdropFilter: "blur(26px) saturate(150%)", WebkitBackdropFilter: "blur(26px) saturate(150%)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.24), 0 30px 80px rgba(16,6,52,0.5)" }}>
            <div style={{ position: "absolute", width: 420, height: 420, right: "-8%", top: "-20%", borderRadius: "50%", background: "radial-gradient(circle, rgba(255,95,162,0.32), transparent 65%)", pointerEvents: "none" }} />
            <div style={{ position: "absolute", width: 380, height: 380, left: "-10%", bottom: "-30%", borderRadius: "50%", background: "radial-gradient(circle, rgba(110,231,249,0.24), transparent 65%)", pointerEvents: "none" }} />
            <div className="mlh-sweep" />
            <div className="mlh-hero-grid">
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <div className="mlh-float" style={{ filter: `drop-shadow(0 10px 22px ${MO_CY}88)` }}>
                    <Badge team={sum} size={56} />
                  </div>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 14px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(255,255,255,0.08)", fontSize: 12, fontWeight: 700, letterSpacing: "0.12em", color: "#fff" }}>
                    <span className="mlh-blink" style={{ width: 8, height: 8, borderRadius: 4, background: HOT, boxShadow: `0 0 10px ${HOT}` }} />
                    IML · IN MIRRORED LIFE
                  </div>
                </div>
                <div style={{ marginTop: 14 }}>
                  <Wordmark uid="hero" big />
                </div>
                <div style={{ fontSize: "clamp(14px, 1.8vw, 17px)", fontWeight: 500, lineHeight: 1.5, color: MUT, marginTop: 4, maxWidth: 520 }}>The more extreme version of football · Tehnawari roots · Pads on</div>
                <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.45, color: "#fff", marginTop: 8, maxWidth: 520 }}>Founded 1935. 2027 is the 93rd season. The title game is the Giga Bowl, and the winner receives the Kowalczyk Trophy.</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(118px, 1fr))", gap: 10, marginTop: 22 }}>
                  {statStrip.map((s) => (
                    <div key={s.l} className="mlh-card" style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 18, padding: "12px 14px", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14)" }}>
                      <div style={{ fontFamily: MONO, fontSize: 30, fontWeight: 700, color: s.c, textShadow: `0 0 18px ${s.c}88`, lineHeight: 1 }}>{s.v}</div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: MUT, marginTop: 6 }}>{s.l}</div>
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 22 }}>
                  <button className="mlh-btn" onClick={() => { setScoreWeek(LIVE_W); go("scores"); }} style={btn(CY, true)}>{scoresLabel}</button>
                  <button className="mlh-btn" onClick={() => openTeam("sum")} style={btn("#C4B5FD", false)}>Meet the Moraine</button>
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "center", minWidth: 0 }}>
                <HeroRing teamId={focusId} />
              </div>
            </div>
          </div>

          {head("Top story", "Featured")}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, marginBottom: 30 }}>
            <div style={{ flex: "2 1 440px", minWidth: 0, position: "relative", overflow: "hidden", borderRadius: 22, padding: "clamp(20px, 4vw, 38px)", background: "linear-gradient(135deg, #E0459A 0%, #7C3AED 48%, #1E9BB8 100%)", border: "1px solid rgba(255,255,255,0.2)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.3), 0 24px 60px rgba(124,58,237,0.4)", minHeight: 320, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
              <div style={{ position: "absolute", right: -40, top: -30, opacity: 0.2 }}>
                <svg width="360" height="360" viewBox="0 0 100 110">
                  <path d="M50 3 L93 27 V83 L50 107 L7 83 V27 Z" fill="none" stroke="#fff" strokeWidth="2" />
                  <path d="M50 18 L80 35 V75 L50 92 L20 75 V35 Z" fill="none" stroke="#fff" strokeWidth="2" />
                </svg>
              </div>
              <div className="mlh-sweep" />
              <div style={{ position: "relative" }}>
                <span style={chip("#fff", true)}>{focusChip}</span>
                <h1 style={{ margin: "14px 0 10px", fontSize: "clamp(34px, 7vw, 72px)", lineHeight: 0.95, fontWeight: 760, letterSpacing: "-0.015em", color: "#fff", textShadow: "0 4px 24px rgba(0,0,0,0.4)" }}>{focusTitle}</h1>
                <p style={{ margin: "0 0 18px", fontSize: "clamp(14px, 2vw, 18px)", lineHeight: 1.45, fontWeight: 600, color: "rgba(255,255,255,0.92)", maxWidth: 640 }}>{focusBody}</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                  <button className="mlh-btn" onClick={() => { setScoreWeek(LIVE_W); go("scores"); }} style={btn("#fff", true)}>{scoresLabel}</button>
                  <button className="mlh-btn" onClick={() => go("standings")} style={btn("#fff", false)}>Standings</button>
                </div>
              </div>
            </div>
            <div style={{ flex: "1 1 280px", display: "flex", flexDirection: "column", gap: 12 }}>
              {[
                { t: started ? `${wkName(LIVE_W)} is ${lwDone ? "final" : "on"}` : "Season kicks off Mar 7", s: started ? (lwDone ? (lwAll === 1 ? "The result with its line score" : `All ${lwAll} results with line scores`) : `${lwRes.length} of ${lwAll} games are final, with line scores`) : `The Moraine open at the ${TEAM_BY_ID[M_OPENER.h].nick} in Week 1. Each game goes final the night it's played.`, go: "scores" as Tab, c: CY },
                { t: "The full 2027 schedule", s: "544 games over 24 weeks, 34 for every team, every kickoff time set. Browse by week or by team", go: "schedule" as Tab, c: AMB },
                { t: "Giga Bowl XLVI · Sep 11", s: champText ? `${teamName(TEAM_BY_ID[CHAMP.all as string])} are the champions` : SEEDS ? "The bracket is set. Each round fills in as the games end" : "Wild Card opens August 21. The bracket is seeds only. Kickoff times and the venue are TBD", go: "playoffs" as Tab, c: AMB },
                { t: "No ties. Overtime decides it", s: "Each possession starts at the opponent's 25. From the third overtime on, conversions from the 2", go: "rules" as Tab, c: HOT },
                { t: "Founded 1935", s: "Ed Kowalczyk, the Kowalczyk Trophy, and the league timeline", go: "league" as Tab, c: GRN },
                { t: "Build a final score", s: "Open the scoreboard calculator", go: "scoreboard" as Tab, c: CY },
              ].map((h) => (
                <button key={h.t} className="mlh-btn mlh-card" onClick={() => go(h.go)} style={{ ...panel, padding: "14px 16px", textAlign: "left", color: "#fff", borderLeft: `4px solid ${h.c}`, flex: 1 }}>
                  <div style={{ fontSize: 17, fontWeight: 720, lineHeight: 1.2, letterSpacing: "-0.01em" }}>{h.t}</div>
                  <div style={{ fontSize: 13, color: MUT, marginTop: 4, fontWeight: 600 }}>{h.s}</div>
                </button>
              ))}
            </div>
          </div>

          {head("Home team", "Spotlight")}
          <div style={{ position: "relative", overflow: "hidden", borderRadius: 24, padding: "clamp(18px, 3vw, 32px)", marginBottom: 30, background: "linear-gradient(180deg, #2A2E33 0%, #163A5C 48%, #14181C 100%)", border: `2px solid ${MO_GUN}`, boxShadow: `0 0 48px ${MO_CY}44, 0 0 28px ${MO_RST}22, inset 0 0 60px rgba(22,58,92,0.35)`, backgroundImage: "radial-gradient(rgba(61,214,232,0.1) 1px, transparent 1.6px)", backgroundSize: "7px 7px" }}>
            <div className="mlh-sweep" />
            <div style={{ position: "relative", display: "flex", flexWrap: "wrap", gap: 28, alignItems: "center" }}>
              <div className="mlh-float" style={{ filter: `drop-shadow(0 0 26px ${MO_CY})` }}>
                <Badge team={sum} size={190} />
              </div>
              <div style={{ flex: "1 1 320px", minWidth: 0 }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <span style={chip(MO_CY, true)}>Home team</span>
                  <span style={chip(MO_CY, false)}>NHC West</span>
                  <span style={chip(MO_RST, false)}>Tayanoa (TY)</span>
                </div>
                <div style={{ fontSize: "clamp(20px, 4vw, 30px)", fontWeight: 800, letterSpacing: "0.2em", color: MUT, marginTop: 10, textTransform: "uppercase" }}>Summitbrook</div>
                <div style={{ fontSize: "clamp(48px, 11vw, 120px)", fontWeight: 900, lineHeight: 0.9, textTransform: "uppercase", color: "#F3F6FA", textShadow: `0 0 30px ${MO_CY}, 0 0 70px ${MO_CY}77` }}>Moraine</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 12, margin: "18px 0" }}>
                  {[
                    { l: "Record", v: `${sumRec.w}–${sumRec.l}` },
                    { l: "Points for", v: String(sumRec.pf) },
                    { l: "Points against", v: String(sumRec.pa) },
                    { l: "Division", v: sumRec.dv },
                    { l: "Streak", v: sumRec.strk || "—" },
                  ].map((m) => (
                    <div key={m.l} style={{ background: "rgba(20,10,52,0.8)", border: `1px solid ${MO_GUN}`, borderRadius: 12, padding: "8px 16px" }}>
                      <div style={{ fontFamily: MONO, fontSize: 28, fontWeight: 900, color: MO_CY, textShadow: `0 0 12px ${MO_CY}` }}>{m.v}</div>
                      <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.16em", color: MUT, textTransform: "uppercase" }}>{m.l}</div>
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: 13, color: MUT, fontWeight: 700, marginBottom: 10 }}>Division rivals: Seattle Undertow, San Jose Specters, Los Angeles Tremors. Every result is canon, simulated game by game in real time.</div>
                <Swatches p={pal(sum)} />
                <div style={{ fontSize: 12, color: DIM, fontWeight: 600, margin: "8px 0 14px" }}>Charcoal granite, deep glacier blue, glacier cyan, iron-oxide rust, gunmetal trim</div>
                <button className="mlh-btn" onClick={() => openTeam("sum")} style={btn(MO_CY, true)}>Open team page</button>
              </div>
            </div>
            {mLast ? (
              <div style={{ position: "relative", marginTop: 22, padding: 16, borderRadius: 16, background: "rgba(20,10,52,0.72)", border: `1px solid ${MO_GUN}` }}>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <div style={{ ...kicker, color: MO_CY }}>{`Latest · ${wkName(mLast.w)} · ${gDate(SCHEDULE.find((g) => g.w === mLast.w && g.h === mLast.h && g.a === mLast.a) as SGame)}, 2027`}</div>
                  <span style={chip(mWon ? GRN : HOT, true)}>{`${mWon ? "W" : "L"} ${mFor}–${mAg}${mLast.ot ? " " + otLabel(mLast.ot) : ""}`}</span>
                </div>
                <div style={{ fontSize: "clamp(18px, 3.4vw, 28px)", fontWeight: 760, letterSpacing: "-0.015em", color: "#fff", marginTop: 6 }}>{`${mHome || mLast.w === 28 ? "vs" : "at"} ${teamName(TEAM_BY_ID[mOpp])}`}</div>
                {lineScore(mLast)}
                {moraineSummary(mLast)}
              </div>
            ) : null}
            <MoraineSchedule onOpen={openTeam} />
          </div>

          {head("League at a glance", "Divisions", <span style={chip(MO_CY, true)}>League complete · 32/32 named</span>)}
          <div style={{ height: 12, borderRadius: 6, background: "rgba(255,255,255,0.07)", overflow: "hidden", marginBottom: 18 }}>
            <div style={{ width: `${progress}%`, height: "100%", borderRadius: 6, background: `linear-gradient(90deg, ${HOT}, ${CY})`, boxShadow: `0 0 14px ${CY}` }} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 14 }}>
            {DIVS.map((d) => {
              const list = divTeams(d.conf, d.div);
              const done = list.every((t) => t.nick !== null);
              const color = d.conf === "AHC" ? HOT : CY;
              return (
                <button key={`${d.conf}-${d.div}`} className="mlh-btn mlh-card" onClick={() => go("teams")} style={{ ...panel, padding: 16, textAlign: "left", color: "#fff", borderTop: `3px solid ${color}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <div style={{ fontSize: 20, fontWeight: 760, letterSpacing: "-0.015em" }}><span style={{ color }}>{d.conf}</span> {d.div}</div>
                    {done ? <span style={chip(GRN, true)}>Complete</span> : <span style={chip(AMB, false)}>Names TBD</span>}
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {list.map((t) => (
                      <Badge key={t.id} team={t} size={42} />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (tab === "scores") {
      return (
        <div className="mlh-fade">
          {head(`${wkName(scoreWeek)} · ${wkRange(scoreWeek)}, 2027`, "Scores", weekPicker(scoreWeek, setScoreWeek))}
          {(() => {
            const wk = SCHEDULE.filter((g) => g.w === scoreWeek).slice().sort(byKick);
            const finals = wk.map((g) => resultFor(g.w, g.h, g.a)).filter((r): r is Result => r !== undefined);
            const left = wk.filter((g) => !resultFor(g.w, g.h, g.a));
            return (
              <Fragment>
                <div style={{ color: MUT, fontWeight: 600, marginBottom: 16, fontSize: 14 }}>
                  {left.length === 0
                    ? "Final scores, simulated by the league office. Canon and locked; finished games are never re-rolled."
                    : finals.length > 0
                      ? `${finals.length} of ${wk.length} games are final. The rest are still to play. Times in ET plus the home team's local time.`
                      : `${wkName(scoreWeek)} hasn't been played yet. Each game goes final the night it's played. Times in ET plus the home team's local time.`}
                </div>
                {finals.map((g) => gameCard(g))}
                {left.length > 0 ? (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12 }}>
                    {left.map((g) => slateRow(g))}
                  </div>
                ) : null}
              </Fragment>
            );
          })()}
          {byesRow(scoreWeek)}
        </div>
      );
    }

    if (tab === "schedule") {
      const modes: { v: "week" | "team"; label: string }[] = [
        { v: "week", label: "By week" },
        { v: "team", label: "By team" },
      ];
      return (
        <div className="mlh-fade">
          {head("2027 regular season", "Schedule", (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {modes.map((m) => (
                <button key={m.v} className="mlh-btn" onClick={() => setSkedMode(m.v)} style={{ padding: "9px 18px", borderRadius: 999, fontWeight: 900, fontSize: 13, letterSpacing: "0.12em", textTransform: "uppercase", color: skedMode === m.v ? "#160C38" : CY, background: skedMode === m.v ? CY : "rgba(255,255,255,0.04)", border: `1px solid ${CY}`, boxShadow: skedMode === m.v ? `0 0 18px ${CY}88` : "none" }}>{m.label}</button>
              ))}
              <button className="mlh-btn" onClick={() => go("playoffs")} style={{ padding: "9px 18px", borderRadius: 999, fontWeight: 900, fontSize: 13, letterSpacing: "0.12em", textTransform: "uppercase", color: "#160C38", background: AMB, border: `1px solid ${AMB}` }}>Playoffs</button>
            </div>
          ))}
          <div style={{ color: MUT, fontWeight: 600, marginBottom: 16, fontSize: 14 }}>544 games over 24 weeks, Sun Mar 7 to Sun Aug 15, 2027. After Week 1, each week runs Tuesday to Monday: midweek games first, then the weekend. Every team plays 34 (17 home, 17 away): 12 weeks with two games, 10 weeks with one, and 2 byes between Weeks 5 and 20. Times in ET plus the home team's local time; one Sunday Night Harrow every week, with Summit Late and the Monday Nightcap out west. The postseason is a separate bracket: Wild Card opens Saturday, August 21, and Giga Bowl XLVI is Saturday, September 11. {SEEDS ? "A playoff game is listed after Week 24 once it is set." : "Postseason kickoff times are not set."}</div>
          {skedMode === "week" ? (
            <Fragment>
              <div style={{ marginBottom: 14 }}>{weekPicker(skedWeek, setSkedWeek)}</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12 }}>
                {SCHEDULE.filter((g) => g.w === skedWeek).slice().sort(byKick).map((g) => slateRow(g))}
              </div>
              {byesRow(skedWeek)}
            </Fragment>
          ) : (
            <div style={{ ...panel }}>
              <select value={skedTeam} onChange={(e: ChangeEvent<HTMLSelectElement>) => setSkedTeam(e.target.value)} style={{ ...selectStyle, maxWidth: 360 }} aria-label="Team">
                {options}
              </select>
              <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 16, flexWrap: "wrap" }}>
                <Badge team={TEAM_BY_ID[skedTeam]} size={64} />
                <div>
                  <div style={{ fontSize: "clamp(22px, 4vw, 32px)", fontWeight: 760, letterSpacing: "-0.015em", color: "#fff" }}>{teamName(TEAM_BY_ID[skedTeam])}</div>
                  <div style={{ fontFamily: MONO, fontWeight: 800, color: MUT, fontSize: 14 }}>{`${records[skedTeam].w}–${records[skedTeam].l} · PF ${records[skedTeam].pf} · PA ${records[skedTeam].pa} · ${TEAM_BY_ID[skedTeam].conf} ${TEAM_BY_ID[skedTeam].div}`}</div>
                </div>
              </div>
              {teamSked(skedTeam, (x: string) => setSkedTeam(x))}
            </div>
          )}
        </div>
      );
    }

    function tieSteps(title: string, steps: string[]) {
      return (
        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: CY }}>{title}</div>
          <ol style={{ margin: "8px 0 0", padding: 0, listStyle: "none", display: "grid", gap: 8 }}>
            {steps.map((step, i) => (
              <li key={`${title}-${i}`} style={{ display: "grid", gridTemplateColumns: "28px minmax(0, 1fr)", gap: 8, alignItems: "start" }}>
                <span style={{ fontFamily: MONO, fontWeight: 800, fontSize: 14, color: AMB }}>{i + 1}</span>
                <span style={{ fontSize: 14.5, lineHeight: 1.45, fontWeight: 650, color: "#fff" }}>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      );
    }

    function tiebreakerBody() {
      return (
        <div className="mlh-prose">
          <p>Clubs are ranked by winning percentage. A record is wins and losses. There are no ties, so the percentage is wins divided by the games in the category being compared.</p>
          <p>Clubs that finish level are separated by the steps below, taken in order. The procedure is the NFL procedure. The first step that separates the clubs sets the order. When three or more clubs are tied and one club is eliminated, begin again at step 1 with the clubs that remain.</p>
          {tieSteps("Two clubs tied for a division", DIV_TIEBREAK)}
          <p style={{ marginTop: 14 }}>The same twelve steps apply when three or more clubs are tied for a division. Head-to-head in that group is the winning percentage in games among those clubs.</p>
          {tieSteps("Two clubs tied for a wild card", WC_TIEBREAK)}
          <p style={{ marginTop: 14 }}>A wild-card comparison is made only after any division tie among the clubs has been broken. Conference record comes before common games. The common-games step needs at least eight common games.</p>
          {tieSteps("Three or more clubs tied for a wild card", WC_GROUP_TIEBREAK)}
        </div>
      );
    }

    if (tab === "standings") {
      const list = DIVS.filter((d) => stFilter === "all" || d.conf === stFilter);
      return (
        <div className="mlh-fade">
          {head("By division", "Standings", pills(stFilter, setStFilter))}
          <div style={{ color: MUT, fontWeight: 600, marginBottom: 16, fontSize: 14 }}>
            {started ? `Canon results through ${THRU >= 24 ? "Week 24, the end of the regular season" : `${lwRes.length} of ${lwAll} games in Week ${LIVE_W}`}, simulated by the league office. The table is listed by winning percentage, then wins. Tied clubs are separated by the tiebreaker below. Seeds 1–4 are the division winners. Seeds 5–7 are the three best remaining clubs in each conference. Only the No. 1 seed gets a bye. Tap a row to open the team.` : "The 2027 season has not started. Every team is 0–0. Games will be simulated in real time, each one the night it's played, starting Sunday, March 7, 2027. Seeds 1–4 will be the division winners, and seeds 5–7 the three best remaining clubs in each conference. Only the No. 1 seed gets a bye. Tied clubs are separated by the tiebreaker below. Tap a row to open the team."}
          </div>
          {list.map((d) => standingsTable(d.conf, d.div))}
          <div id="tiebreakers" className="mlh-anchor" style={{ ...panel, marginTop: 18 }}>
            <div style={kicker}>Official procedure</div>
            <h3 style={{ margin: "4px 0 12px", fontSize: 26, fontWeight: 760, letterSpacing: "-0.02em", color: "#fff" }}>Tiebreakers</h3>
            {tiebreakerBody()}
          </div>
          <div style={{ textAlign: "center", marginTop: 16 }}>
            <button className="mlh-btn" onClick={() => { setScoreWeek(LIVE_W); go("scores"); }} style={btn(CY, true)}>{scoresLabel}</button>
          </div>
        </div>
      );
    }

    if (tab === "teams") {
      const confs: Conf[] = teamFilter === "all" ? ["AHC", "NHC"] : [teamFilter];
      return (
        <div className="mlh-fade">
          {head("32 clubs", "Teams", pills(teamFilter, setTeamFilter))}
          {selected ? teamPanel(selected) : <div style={{ color: MUT, fontWeight: 600, marginBottom: 16, fontSize: 14 }}>Tap any badge tile to open its team page.</div>}
          {confs.map((c) => (
            <div key={c} style={{ marginBottom: 30 }}>
              {confBanner(c)}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16, marginTop: 16 }}>
                {(["East", "North", "South", "West"] as Div[]).map((d) => divisionCard(c, d))}
              </div>
            </div>
          ))}
          <div style={{ fontSize: 12, color: DIM, fontWeight: 600 }}>City codes are design placeholders, not canon. Hex values interpret the locked color names; white in a scheme is used as trim only, never as a dominant look.</div>
        </div>
      );
    }

    if (tab === "scoreboard") {
      const tied = totalA === totalB;
      const winner = totalA > totalB ? nameOf(calcA, "Team A") : nameOf(calcB, "Team B");
      return (
        <div className="mlh-fade">
          {head("Score calculator", "Scoreboard", <button className="mlh-btn" onClick={() => { setTallyA(NO_TALLY); setTallyB(NO_TALLY); }} style={btn(HOT, false)}>Reset board</button>)}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "stretch" }}>
            {ledPanel("a")}
            {ledPanel("b")}
          </div>
          <div style={{ ...panel, marginTop: 18, textAlign: "center", border: `1px solid ${AMB}66` }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.2em", color: AMB }}>FINAL LINE</div>
            <div style={{ fontSize: "clamp(20px, 4vw, 34px)", fontWeight: 760, letterSpacing: "-0.015em", color: "#fff", margin: "6px 0" }}>
              {nameOf(calcA, "Team A")} {totalA} – {totalB} {nameOf(calcB, "Team B")}
            </div>
            <div style={{ fontWeight: 700, color: tied ? AMB : GRN }}>{tied ? "Tied. There are no ties in harrow, so overtime decides the winner." : `${winner} lead`}</div>
            <div style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: DIM }}>A what-if calculator only. Canon scores come from the league sim, and none are filled in before a game is played. Touchdown 14. After each touchdown, a team kicks the extra point for 2 or goes for the conversion for 4, never both. Field goal 6. A safety scores 4. A safety on the try after a touchdown scores 2. A defensive return of a try to the other end zone scores 4.</div>
          </div>
        </div>
      );
    }

    function seedLine(seed: number, role: string, id?: string | null) {
      return (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 12px", borderRadius: 14, background: "rgba(8,4,28,0.45)", border: `1px solid ${LINE}` }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.14em", color: DIM }}>{`NO. ${seed}`}</div>
            <div style={{ fontSize: 18, fontWeight: 760, color: "#fff", letterSpacing: "-0.02em" }}>{id ? teamName(TEAM_BY_ID[id]) : "TBD"}</div>
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, color: MUT, textAlign: "right" }}>{role}</div>
        </div>
      );
    }

    // a playoff game that is set: both clubs, their seeds, the kickoff, and the final once it is over
    function poGame(p: { w: number; hi: number; lo: number; g: SGame }) {
      const g = p.g;
      const r = resultFor(g.w, g.h, g.a);
      const on = Date.now() >= g.ms;
      const line = (id: string, seed: number, sc: number | null, win: boolean, role: string) => (
        <button className="mlh-btn" onClick={() => openTeam(id)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 12px", borderRadius: 14, background: "rgba(8,4,28,0.45)", border: `1px solid ${LINE}`, color: r && !win ? MUT : "#fff", textAlign: "left" }}>
          <Badge team={TEAM_BY_ID[id]} size={30} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "block", fontSize: 11, fontWeight: 800, letterSpacing: "0.14em", color: DIM }}>{seed > 0 ? `NO. ${seed}` : `${TEAM_BY_ID[id].conf} CHAMPION`}</span>
            <span style={{ display: "block", fontSize: 16, fontWeight: 760, letterSpacing: "-0.02em" }}>{teamName(TEAM_BY_ID[id])}</span>
          </span>
          {sc !== null ? <span style={{ fontFamily: MONO, fontWeight: 900, fontSize: 24, color: win ? GRN : DIM }}>{sc}</span> : <span style={{ fontSize: 12, fontWeight: 700, color: MUT }}>{role}</span>}
        </button>
      );
      return (
        <div key={`${g.w}-${g.h}-${g.a}`} style={{ display: "grid", gap: 6, marginBottom: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontFamily: MONO, fontSize: 12, fontWeight: 800, color: "#fff" }}>{`${gDay(g)} ${gDate(g)} · ${kickText(g)}`}</span>
            {r ? <span style={chip(GRN, true)}>{r.ot ? `Final/${otLabel(r.ot)}` : "Final"}</span> : <span style={chip(on ? AMB : CY, false)}>{on ? "In progress" : "Upcoming"}</span>}
          </div>
          {line(g.h, p.hi, r ? r.hs : null, !!r && r.hs > r.as, p.hi > 0 ? "Hosts" : "")}
          {line(g.a, p.lo, r ? r.as : null, !!r && r.as > r.hs, p.hi > 0 ? "Visits" : "")}
          {r ? lineScore(r) : null}
        </div>
      );
    }

    function conferenceBracket(conf: Conf) {
      const color = conf === "AHC" ? HOT : CY;
      const set = (w: number) => PO.filter((p) => p.w === w && p.conf === conf).sort((x, y) => byKick(x.g, y.g));
      const top = SEEDS ? SEEDS[conf][0] : null;
      return (
        <section className="mlh-card mlh-anchor" style={{ ...panel, borderTop: `3px solid ${color}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
            <div style={{ fontSize: 22, fontWeight: 760, letterSpacing: "-0.02em", color: "#fff" }}>{conf}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: MUT }}>{CONF_NAME[conf]}</div>
          </div>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: color, margin: "16px 0 8px" }}>Wild Card · Aug 21–23</div>
          <div style={{ display: "grid", gap: 12 }}>
            {set(25).length > 0 ? set(25).map((p) => poGame(p)) : WC_PAIRS.map((g) => (
              <div key={`${conf}-${g.hi}`} style={{ display: "grid", gap: 6 }}>
                {seedLine(g.hi, "Hosts")}
                {seedLine(g.lo, "Visits")}
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12 }}>{seedLine(1, "Bye · hosts in the divisional round", top)}</div>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: color, margin: "18px 0 8px" }}>Divisional · Aug 28–29</div>
          {set(26).length > 0 ? set(26).map((p) => poGame(p)) : <div className="mlh-prose">
            <p>The round reseeds. The No. 1 seed hosts the lowest seed still alive. The other game is the two clubs that remain, and the higher seed hosts. Both clubs in each game are TBD.</p>
          </div>}
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: color, margin: "16px 0 8px" }}>Conference championship · Sep 5</div>
          {set(27).length > 0 ? set(27).map((p) => poGame(p)) : <div className="mlh-prose">
            <p>The two divisional winners meet. The higher seed hosts. Both clubs are TBD.</p>
          </div>}
        </section>
      );
    }

    if (tab === "playoffs") {
      const gbSet = PO.find((p) => p.w === 28);
      const who = (c: Conf) => { const id = CHAMP[c]; return id ? teamName(TEAM_BY_ID[id]) : `${c} champion TBD`; };
      const gbKick = gbSet ? `Kickoff ${fmt12(gbSet.g.et)} ET` : "Kickoff TBD";
      return (
        <div className="mlh-fade">
          {head("2027 postseason", "Playoffs", <span style={chip(AMB, true)}>{champText ? "Champions crowned" : SEEDS ? "Bracket set" : "Seeds only"}</span>)}
          <div style={{ position: "relative", overflow: "hidden", borderRadius: 28, padding: "clamp(18px, 4vw, 36px)", marginBottom: 18, background: "linear-gradient(145deg, #7C3AED 0%, #B45309 46%, #1E9BB8 100%)", border: "1px solid rgba(255,255,255,0.22)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.28), 0 24px 60px rgba(124,58,237,0.35)" }}>
            <div className="mlh-sweep" />
            <div style={{ position: "relative" }}>
              <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase", color: "rgba(255,255,255,0.86)" }}>Championship</div>
              <div style={{ fontFamily: MONO, fontSize: "clamp(64px, 16vw, 120px)", fontWeight: 900, lineHeight: 0.85, letterSpacing: "-0.04em", color: "#fff", textShadow: "0 8px 30px rgba(0,0,0,0.35)" }}>XLVI</div>
              <h2 style={{ margin: "6px 0 8px", fontSize: "clamp(32px, 6vw, 56px)", lineHeight: 0.95, fontWeight: 760, letterSpacing: "-0.03em", color: "#fff" }}>Giga Bowl</h2>
              <p style={{ margin: "0 0 14px", maxWidth: 560, fontSize: 16, lineHeight: 1.45, fontWeight: 650, color: "rgba(255,255,255,0.94)" }}>Saturday, September 11, 2027, in prime time. The winner receives the Kowalczyk Trophy. The American Harrow Conference champion meets the National Harrow Conference champion. {champText ? champText : gbSet ? "Both clubs are set." : CHAMP.AHC || CHAMP.NHC ? "One club is in." : "Neither club is known yet."}</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <span style={chip("#fff", true)}>{gbKick}</span>
                <span style={chip("#fff", true)}>Venue TBD</span>
                <span style={chip("#fff", false)}>{who("AHC")}</span>
                <span style={chip("#fff", false)}>{who("NHC")}</span>
              </div>
            </div>
          </div>

          {SEEDS ? null : <div style={{ ...panel, marginBottom: 18, borderLeft: `4px solid ${AMB}` }}>
            <div style={{ fontSize: 16, fontWeight: 750, color: "#fff", marginBottom: 6 }}>No clubs are in this bracket</div>
            <div style={{ fontSize: 14, lineHeight: 1.5, fontWeight: 600, color: MUT }}>{started ? "The regular season is still going" : "Week 1 is Sunday, March 7, 2027. The regular season has not been played"}, so every seed is shown as TBD. This page does not assign clubs, and it does not show a result.</div>
          </div>}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 12, marginBottom: 18 }}>
            {PLAYOFF_ROUNDS.map((r) => (
              <div key={r.id} className="mlh-card" style={{ ...panel, padding: 16, borderTop: `3px solid ${r.id === "gb" ? AMB : CY}` }}>
                <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: DIM }}>{r.games}</div>
                <div style={{ fontSize: 20, fontWeight: 760, letterSpacing: "-0.02em", color: "#fff", marginTop: 4 }}>{r.name}</div>
                <div style={{ fontFamily: MONO, fontSize: 13, fontWeight: 800, color: CY, marginTop: 6 }}>{r.dates}</div>
                <div style={{ fontSize: 13, lineHeight: 1.4, fontWeight: 600, color: MUT, marginTop: 8 }}>{r.id === "gb" && gbSet ? r.note.replace("Kickoff TBD", gbKick) : r.note}</div>
              </div>
            ))}
          </div>

          {head("Fourteen clubs", "How the field is built")}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12, marginBottom: 22 }}>
            {[
              ["14 clubs", "Seven from the AHC and seven from the NHC."],
              ["Seeds 1–4", "The four division winners in each conference, ordered by record."],
              ["Seeds 5–7", "The three best clubs that did not win a division."],
              ["The bye", "Only the No. 1 seed skips the Wild Card."],
              ["Wild Card", "No. 2 vs No. 7, No. 3 vs No. 6, No. 4 vs No. 5. The higher seed hosts."],
              ["Divisional", "The round reseeds. The No. 1 seed hosts the lowest seed still alive."],
            ].map((row) => (
              <div key={row[0]} style={{ ...panel, padding: 16 }}>
                <div style={{ fontSize: 16, fontWeight: 760, color: "#fff" }}>{row[0]}</div>
                <div style={{ fontSize: 14, lineHeight: 1.45, fontWeight: 600, color: MUT, marginTop: 4 }}>{row[1]}</div>
              </div>
            ))}
          </div>

          {head("By conference", "Bracket")}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14, marginBottom: 18 }}>
            {conferenceBracket("AHC")}
            {conferenceBracket("NHC")}
          </div>
          <div style={{ ...panel, textAlign: "center" }}>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.16em", color: AMB }}>GIGA BOWL XLVI · SATURDAY, SEPTEMBER 11, 2027</div>
            <div style={{ fontSize: "clamp(22px, 4vw, 34px)", fontWeight: 760, color: "#fff", marginTop: 8 }}>{`${who("AHC")} · ${who("NHC")}`}</div>
            {gbSet ? <div style={{ maxWidth: 560, margin: "14px auto 0", textAlign: "left" }}>{poGame(gbSet)}</div> : null}
            <div style={{ fontSize: 14, fontWeight: 650, color: MUT, marginTop: 6 }}>Prime time. {gbKick}. Venue TBD. The winner receives the Kowalczyk Trophy.</div>
          </div>
        </div>
      );
    }

    if (tab === "league") {
      return (
        <div className="mlh-fade">
          {head("Since 1935", "The league")}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 18 }}>
            {[
              { v: "1935", l: "Founded", c: AMB },
              { v: "93rd", l: "Season in 2027", c: CY },
              { v: "1952", l: "First Kowalczyk Trophy", c: HOT },
              { v: "1982", l: "Giga Bowl I", c: GRN },
            ].map((s) => (
              <div key={s.l} className="mlh-card" style={{ ...panel, padding: "14px 16px" }}>
                <div style={{ fontFamily: MONO, fontSize: 32, fontWeight: 800, color: s.c, lineHeight: 1 }}>{s.v}</div>
                <div style={{ fontSize: 13, fontWeight: 650, color: MUT, marginTop: 6 }}>{s.l}</div>
              </div>
            ))}
          </div>
          <div className="mlh-prose" style={{ ...panel, marginBottom: 18 }}>
            <p>Harrow is an Indigenous sport, just like hockey and lacrosse. It began with the Tehnawari, who played it as rezgrid, with no pads, for centuries before there was a league. The raw version lives on as rezgrid on the rez.</p>
            <p>Major League Harrow was founded in 1935. The National Football League was founded in 1920, so the MLH is fifteen years younger. The first MLH season was 1935. The 2027 season is the 93rd.</p>
            <p>Football players play harrow too. The MLH regular season runs from March to August, when football isn’t in season, so a player can play both.</p>
            <p>The championship game is the Giga Bowl. The winner receives the Kowalczyk Trophy. The trophy was first awarded in 1952. The championship game took the name Giga Bowl in 1982, and Giga Bowl I was played that year. Giga Bowl XLVI is the 2027 title game.</p>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 22 }}>
            <button className="mlh-btn" onClick={() => go("playoffs")} style={btn(AMB, true)}>2027 playoff schedule</button>
            <button className="mlh-btn" onClick={() => openTeam("pit")} style={btn(CY, false)}>Pittsburgh Bessemers</button>
          </div>

          {head("Founding commissioner", "Ed Kowalczyk")}
          <div style={{ ...panel, marginBottom: 22, background: "linear-gradient(160deg, rgba(226,78,0,0.16), rgba(255,255,255,0.05))" }}>
            <div style={{ fontSize: "clamp(28px, 5vw, 42px)", fontWeight: 760, letterSpacing: "-0.03em", color: "#fff", lineHeight: 1.05 }}>Edward “Ed” Kowalczyk</div>
            <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: AMB, marginTop: 8 }}>1890–1951 · Ambridge, Pennsylvania</div>
            <div className="mlh-prose" style={{ marginTop: 14 }}>
              <p>He grew up in Ambridge, a steel town on the Ohio River outside Pittsburgh. His father worked at the mill. He was a guard at Pitt from 1909 through 1911, then coached high school football in western Pennsylvania from 1912 through 1932.</p>
              <p>He thought football was going soft. He learned a rougher game from Tehnawari players, and in the late 1920s he wrote down the pro rules in his basement. He did not invent harrow. The first organized games under his rulebook were played around Pittsburgh in 1930.</p>
              <p>He was the founding commissioner in 1935 and held the office until he died of a heart attack in 1951, at 61. The league named the championship trophy for him the next season. The pro game’s Pittsburgh roots, and the Pittsburgh Bessemers, run through him.</p>
            </div>
          </div>

          {head("Rezgrid to 2027", "Timeline")}
          <div style={{ ...panel }}>
            {LEAGUE_TIMELINE.map((row, i) => (
              <div key={row.y} style={{ display: "grid", gridTemplateColumns: "minmax(92px, 128px) 1fr", gap: 12, padding: "12px 0", borderTop: i === 0 ? "none" : `1px solid ${LINE}` }}>
                <div style={{ fontFamily: MONO, fontWeight: 800, fontSize: 14, color: CY }}>{row.y}</div>
                <div style={{ fontSize: 15, lineHeight: 1.45, fontWeight: 650, color: "#fff" }}>{row.t}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    const ruleJump: { id: string; label: string }[] = [
      { id: "r-score", label: "Scoring" },
      { id: "r-try", label: "After a touchdown" },
      { id: "r-safety", label: "Safeties" },
      { id: "r-return", label: "Defensive return" },
      { id: "r-downs", label: "Downs" },
      { id: "r-live", label: "Live ball" },
      { id: "r-maul", label: "The Maul" },
      { id: "r-raid", label: "Turnover Raid" },
      { id: "r-trick", label: "Trick plays" },
      { id: "r-kick", label: "Kicking" },
      { id: "r-onside", label: "Onside kicks" },
      { id: "r-ot", label: "Overtime" },
      { id: "r-field", label: "Field" },
      { id: "r-roster", label: "Roster" },
      { id: "r-line", label: "Lineup" },
      { id: "r-pen", label: "Penalties" },
      { id: "r-hit", label: "Hitting" },
      { id: "r-qb", label: "Quarterback" },
      { id: "r-tie", label: "Tiebreakers" },
    ];

    function rule(id: string, title: string, paras: string[]) {
      return (
        <section id={id} className="mlh-anchor mlh-prose" style={{ ...panel, marginBottom: 12 }}>
          <h3 style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 760, color: "#fff" }}>{title}</h3>
          {paras.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </section>
      );
    }

    function jumpRule(id: string) {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    return (
      <div className="mlh-fade">
        {head("Office copy", "The rulebook")}
        <div className="mlh-jumps" style={{ marginBottom: 16 }}>
          {ruleJump.map((j) => (
            <button key={j.id} className="mlh-btn" onClick={() => jumpRule(j.id)} style={{ padding: "8px 14px", borderRadius: 999, border: `1px solid ${LINE}`, background: "rgba(255,255,255,0.06)", color: "#fff", fontWeight: 700, fontSize: 13 }}>{j.label}</button>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, marginBottom: 14 }}>
          {[
            { p: "14", n: "Touchdown", d: "Then kick it or go for it", c: HOT },
            { p: "2", n: "Extra point", d: "The kick after a touchdown", c: CY },
            { p: "4", n: "Conversion", d: "Go for it from the 2", c: CY },
            { p: "6", n: "Field goal", d: "Worth 6", c: AMB },
            { p: "4", n: "Safety", d: "2 on the try after a touchdown", c: GRN },
            { p: "4", n: "Defensive return", d: "A try, taken back the length of the field", c: HOT },
          ].map((s) => (
            <div key={s.n} className="mlh-card" style={{ ...panel, padding: 16, borderTop: `3px solid ${s.c}` }}>
              <div style={{ fontFamily: MONO, fontSize: 48, fontWeight: 900, color: s.c, textShadow: `0 0 18px ${s.c}`, lineHeight: 1 }}>{s.p}</div>
              <div style={{ fontSize: 18, fontWeight: 760, letterSpacing: "-0.02em", color: "#fff", marginTop: 6 }}>{s.n}</div>
              <div style={{ fontSize: 13, color: MUT, fontWeight: 600, marginTop: 2 }}>{s.d}</div>
            </div>
          ))}
        </div>
        <div style={{ ...panel, textAlign: "center", marginBottom: 18, background: "linear-gradient(100deg, rgba(255,95,162,0.2), rgba(110,231,249,0.18))" }}>
          <div style={{ fontFamily: MONO, fontSize: "clamp(34px, 8vw, 72px)", fontWeight: 900, color: "#fff", textShadow: `0 0 24px ${CY}` }}>14 + 2 or 4</div>
          <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.16em", color: MUT }}>KICK IT FOR 16 OR GO FOR 18</div>
        </div>

        {rule("r-score", "Scoring", [
          "A touchdown scores 14 points. A field goal scores 6. A safety scores 4.",
          "After a score, the scoring team kicks off. The exception is a safety: the team that gave it up free-kicks.",
        ])}

        {rule("r-try", "After a touchdown", [
          "The scoring team gets one try and picks one of two ways to use it. It can kick the extra point for 2, or go for the conversion for 4.",
          "The extra point is snapped from the 15-yard line and the conversion from the 2, the same spots as the NFL. A touchdown and a kick make 16. A touchdown and a conversion make 18.",
        ])}

        {rule("r-safety", "Safeties", [
          "A safety in the ordinary run of play scores 4 points. It is a safety when the ball carrier is held down for the 2-count in his own end zone, when the offense puts the ball out of bounds behind its own goal line, or when the offense fouls in its own end zone. Holding and intentional grounding are examples of that foul.",
          "The team that gave up the safety free-kicks from its own 20-yard line. The team that scored keeps the points and receives the ball.",
          "A safety on the try after a touchdown scores 2 points, and either team can score it. One such play is a defender who intercepts or recovers the ball, retreats into his own end zone, and is held down there. It is rare.",
        ])}

        {rule("r-return", "Defensive return", [
          "If the defense blocks the kick, intercepts a pass, or recovers a fumble on the try after a touchdown and returns the ball to the other end zone, the defense scores 4 points.",
        ])}

        {rule("r-downs", "Downs", [
          "The offense has 4 downs to gain 20 yards. If it gets there, it has a new set of 4.",
          "On fourth down a team can punt, kick a field goal, or go for it. If it goes for it and comes up short, the other team takes over at that spot.",
          "A play ends when the ball carrier is held down for a 2-count, when the ball or the carrier goes out of bounds, when a pass hits the ground, or on a score.",
        ])}

        {rule("r-live", "Live ball", [
          "There is no limit on laterals. Any player who has the ball can lateral it to any teammate, anywhere on the field, as many times as the play allows.",
          "A tackle does not end the play by itself. The carrier is down only when he has been held down for a 2-count, and he can still lateral until the count is up.",
        ])}

        {rule("r-maul", "The Maul", [
          "When a ball carrier is wrapped up but still on his feet, his teammates can pile in and shove him forward while the defense shoves back.",
          "The Maul is live until the carrier is held down for the 2-count, he scores, or the ball comes out.",
        ])}

        {rule("r-raid", "Turnover Raid", [
          "A turnover stays live. The team that took the ball away can run it back and lateral it all the way to the other end zone.",
        ])}

        {rule("r-trick", "Trick plays", [
          "Trick plays are legal on any down and any kick, and they never have to be declared. That covers fake punts, fake field goals, flea flickers, and anything else a team can draw up.",
        ])}

        {rule("r-kick", "Kicking", [
          "Harrow has kickoffs, punts, and field goals, with one kicker, one punter, and one ball. Kickoffs are from the kicking team’s own 35-yard line, the same as the NFL.",
          "There are no fair catches. A player who fields a kick or a punt plays it live, and he can be hit as soon as he has it.",
        ])}

        {rule("r-onside", "Onside kicks", [
          "An onside kick must travel 10 yards before the kicking team can recover it, the same as the NFL. A team can try one at any point in the game, and it does not have to be declared.",
        ])}

        {rule("r-ot", "Overtime", [
          "There are no ties. The same overtime is used in the regular season and the playoffs. It follows the NCAA Division I FBS procedure.",
          "A coin toss opens overtime. Each team receives one possession in an overtime period. Each possession starts at the opponent’s 25-yard line. There is no game clock.",
          "In the first overtime period, a team that scores a touchdown can kick the extra point or go for the conversion. In the second, it must go for the conversion.",
          "Beginning with the third overtime period, the teams do not run drives. They alternate conversion tries from the 2-yard line until one team scores and the other does not.",
          "Each team has one timeout per overtime period. The team that goes first alternates each overtime period.",
        ])}

        <section id="r-field" className="mlh-anchor" style={{ marginBottom: 12 }}>
          <div style={{ ...panel, marginBottom: 12 }} className="mlh-prose">
            <h3 style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 760, color: "#fff" }}>The field</h3>
            <p>A harrow field is the same size as an NFL field. The field of play is 100 yards. Each end zone is 10 yards. The whole field is 120 yards (360 feet) long and 53⅓ yards (160 feet) wide. Midfield is the 50.</p>
            <p>Games are played outdoors. The sidelines and end lines work the way they do in football, so a player who steps on one is out of bounds.</p>
          </div>
          <div style={{ borderRadius: 20, overflow: "hidden", border: `1px solid ${LINE}`, boxShadow: `0 0 40px ${CY}22`, marginBottom: 12 }}>
            <FieldSVG />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
            {[
              ["Field of play", "100 yards"],
              ["End zones", "10 yards each"],
              ["Total length", "120 yd · 360 ft"],
              ["Width", "53⅓ yd · 160 ft"],
              ["Midfield", "The 50"],
              ["Setting", "Outdoors"],
            ].map((f) => (
              <div key={f[0]} style={{ background: "rgba(255,255,255,0.035)", border: `1px solid ${LINE}`, borderRadius: 12, padding: "10px 14px" }}>
                <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: DIM }}>{f[0]}</div>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#fff", marginTop: 2 }}>{f[1]}</div>
              </div>
            ))}
          </div>
        </section>

        {rule("r-roster", "Roster", [
          "The roster is twice an NFL roster. A club carries 106 players. Ninety-six are active on game day. The practice squad is 32.",
        ])}

        {rule("r-line", "Lineup", [
          "Each side fields 11 players, and they wear pads. The offense has one quarterback. Past that, a team lines up however it likes.",
        ])}

        <section id="r-pen" className="mlh-anchor" style={{ ...panel, marginBottom: 12 }}>
          <h3 style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 760, color: "#fff" }}>Penalties</h3>
          <div className="mlh-prose">
            <p>The foul list is the NFL list, at NFL distances. Defensive pass interference is a spot foul.</p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 10, marginTop: 12 }}>
            {[
              ["5", "False start, offside, delay of game, illegal formation."],
              ["10", "Offensive holding, intentional grounding, illegal block in the back."],
              ["15", "Personal fouls, roughing the passer, facemask, unsportsmanlike conduct."],
            ].map((row) => (
              <div key={row[0]} style={{ borderRadius: 16, padding: 14, background: "rgba(8,4,28,0.4)", border: `1px solid ${LINE}` }}>
                <div style={{ fontFamily: MONO, fontSize: 36, fontWeight: 900, color: AMB, lineHeight: 1 }}>{row[0]}</div>
                <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", color: DIM, margin: "4px 0 6px" }}>YARDS</div>
                <div style={{ fontSize: 14, lineHeight: 1.4, fontWeight: 650, color: "#fff" }}>{row[1]}</div>
              </div>
            ))}
          </div>
        </section>

        {rule("r-hit", "Hitting", [
          "Contact on every snap is at a rugby level. A hit may be harder, and it may last longer, than a hit in the NFL. A gang tackle is legal. Driving a ball carrier backward is legal.",
          "The following are illegal, and each is 15 yards: leading with the crown of the helmet, grabbing the facemask, a horse-collar tackle, a hit on a defenseless receiver, and a hit on a player after the play is over.",
        ])}

        {rule("r-qb", "Quarterback", [
          "There is one quarterback. While he has the ball, he may be hit like any other ball carrier.",
          "Once he has thrown it, he has the same protection as an NFL passer. Roughing the passer is 15 yards.",
        ])}

        <section className="mlh-anchor mlh-prose" style={{ ...panel, marginBottom: 12 }}>
          <h3 style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 760, color: "#fff" }}>Season and postseason</h3>
          <p>The regular season is 34 games over 24 weeks, double the NFL’s 17. Each club plays twice in 12 weeks, once midweek and once on the weekend, and once in 10 weeks. Each club has two bye weeks. A club always has at least three full days between kickoffs. There are no ties. The league has 32 clubs in two conferences, the AHC and the NHC. Each conference has East, North, South, and West divisions of four.</p>
          <p>Every club plays all 31 others. The schedule is six games against the three division rivals, home and away; one game against each of the other 12 clubs in the conference; and one game against each of the 16 clubs in the other conference. Seventeen games are at home and seventeen are away.</p>
          <p>The postseason is 14 clubs, seven from each conference. Seeds 1 through 4 are the division winners. Seeds 5 through 7 are the three best clubs that did not win a division. Clubs level on winning percentage are separated by the standings tiebreaker. Only the No. 1 seed has a bye. The Wild Card pairings are 2 against 7, 3 against 6, and 4 against 5, and the higher seed hosts. The divisional round reseeds, and the No. 1 seed hosts the lowest seed still alive. The conference championships follow. The title game is the Giga Bowl, and the winner receives the Kowalczyk Trophy.</p>
          <p>The 2027 postseason dates are Wild Card Saturday, August 21 through Monday, August 23; divisional round Saturday, August 28 and Sunday, August 29; conference championships Sunday, September 5; Giga Bowl XLVI Saturday, September 11, in prime time. Kickoff times for those games, and the Giga Bowl venue, are to be determined. The bracket is filled from the regular season. Week 1 is Sunday, March 7, 2027.</p>
        </section>

        <section id="r-tie" className="mlh-anchor" style={{ ...panel }}>
          <h3 style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 760, color: "#fff" }}>Standings tiebreakers</h3>
          {tiebreakerBody()}
        </section>
      </div>
    );
  })();

  const sideGlass: CSSProperties = {
    background: "linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.04) 100%)",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 28,
    padding: 14,
    backdropFilter: "blur(26px) saturate(160%)",
    WebkitBackdropFilter: "blur(26px) saturate(160%)",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18), 0 24px 60px rgba(10,4,36,0.45)",
  };
  const shortLabel: { [k: string]: string } = { home: "Home", scores: "Scores", standings: "Table", schedule: "Schedule", playoffs: "Playoffs", league: "League", teams: "Teams", scoreboard: "Board", rules: "Rules" };

  return (
    <div ref={rootRef} className="mlh" style={{ fontFamily: FONT, color: INK, position: "relative", overflow: "clip", borderRadius: 26, width: "100%", minHeight: 760, background: "radial-gradient(900px 620px at 0% 0%, rgba(124,58,237,0.75) 0%, transparent 60%), radial-gradient(800px 560px at 100% 8%, rgba(219,39,119,0.42) 0%, transparent 60%), radial-gradient(900px 700px at 70% 100%, rgba(14,116,144,0.55) 0%, transparent 62%), linear-gradient(160deg, #1D0F4E 0%, #140A36 55%, #0B1838 100%)" }}>
      <style>{CSS}</style>
      <div className="mlh-orb" style={{ width: 380, height: 380, left: "-6%", top: "6%", background: "rgba(139,92,246,0.42)" }} />
      <div className="mlh-orb" style={{ width: 320, height: 320, right: "-4%", top: "28%", background: "rgba(255,95,162,0.28)", animationDelay: "-6s" }} />
      <div className="mlh-orb" style={{ width: 420, height: 420, left: "35%", bottom: "-8%", background: "rgba(45,212,191,0.26)", animationDelay: "-11s" }} />

      <div className="mlh-shell">
        <aside className="mlh-side" style={sideGlass}>
          <button className="mlh-btn" onClick={() => go("home")} aria-label="MLH home" style={{ display: "flex", alignItems: "center", gap: 12, background: "transparent", border: "none", color: "#fff", padding: "6px 6px 14px", textAlign: "left" }}>
            <NavMark />
            <span>
              <span style={{ display: "block", fontSize: 15, fontWeight: 700, letterSpacing: "-0.01em" }}>Major League Harrow</span>
              <span style={{ display: "block", fontSize: 12, color: MUT, fontWeight: 500 }}>IML · 2027 · 93rd season</span>
            </span>
          </button>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: DIM, padding: "4px 10px 6px" }}>Browse</div>
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button key={t.id} className="mlh-nav" onClick={() => go(t.id)} aria-current={active ? "page" : undefined} style={{ color: active ? "#fff" : MUT, fontWeight: active ? 700 : 600, fontSize: 14.5, background: active ? "linear-gradient(135deg, rgba(139,92,246,0.42), rgba(255,95,162,0.2))" : undefined, borderColor: active ? "rgba(255,255,255,0.16)" : undefined, boxShadow: active ? "inset 0 1px 0 rgba(255,255,255,0.22), 0 10px 26px rgba(124,58,237,0.35)" : undefined }}>
                <NavIcon id={t.id} uid="s" size={34} />
                <span>{t.label}</span>
                {active ? <span style={{ marginLeft: "auto", width: 6, height: 6, borderRadius: 3, background: CY, boxShadow: `0 0 10px ${CY}` }} /> : null}
              </button>
            );
          })}
          <div style={{ marginTop: 14, padding: 14, borderRadius: 20, background: "linear-gradient(160deg, rgba(110,231,249,0.16), rgba(139,92,246,0.14))", border: "1px solid rgba(255,255,255,0.12)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14)" }}>
            {(() => {
              const ng: SGame | null = teamGames(focusId).find((g) => g.ms > Date.now()) || null;
              const og = ng ? TEAM_BY_ID[ng.h === focusId ? ng.a : ng.h] : null;
              const kickLabel = focusId === "sum" ? "Moraine kickoff" : `${focusNick} kickoff`;
              return (
                <Fragment>
                  <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: CY }}>{THRU > 0 ? `Thru ${THRU > 24 ? wkName(THRU) : `week ${THRU}`} · Next up` : kickLabel}</div>
                  <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4, color: "#fff" }}>{ng ? `${gDay(ng)}, ${gDate(ng)}, 2027` : doneLine(focusId)}</div>
                  {ng ? <div style={{ fontFamily: MONO, fontSize: 11.5, fontWeight: 700, marginTop: 2, color: MUT }}>{focusId === "sum" ? `${sbTime(ng)} CRT · ${fmt12(ng.et)} ET` : kickText(ng)}</div> : null}
                  {ng && og ? (
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
                      <Badge team={focus} size={30} />
                      <span style={{ fontSize: 12, color: MUT, fontWeight: 600 }}>{ng.h === focusId || ng.w === 28 ? "vs" : "at"}</span>
                      <Badge team={og} size={30} />
                      <span style={{ marginLeft: "auto", fontFamily: MONO, fontSize: 13, fontWeight: 700, color: "#fff" }}>{`${daysTo(ng.ms)}d`}</span>
                    </div>
                  ) : null}
                </Fragment>
              );
            })()}
          </div>
          <div id="notifySlot" style={{ marginTop: 10 }} />
        </aside>

        <main style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", overflow: "hidden", borderRadius: 999, marginBottom: 18, background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.14)" }}>
            <div style={{ flexShrink: 0, margin: 5, padding: "7px 14px", borderRadius: 999, background: `linear-gradient(135deg, ${BL}, ${HOT})`, fontSize: 11.5, fontWeight: 700, letterSpacing: "0.14em", color: "#fff", display: "flex", alignItems: "center", gap: 8, boxShadow: "0 6px 18px rgba(139,92,246,0.45)" }}>
              <span className="mlh-blink" style={{ width: 7, height: 7, borderRadius: 4, background: "#fff" }} />
              SCORES
            </div>
            <div style={{ overflow: "hidden", flex: 1 }}>
              <div className="mlh-track">
                {[0, 1].map((half) => (
                  <div key={half} style={{ display: "flex", minWidth: "100%", justifyContent: "space-around", alignItems: "center", gap: 36, padding: "0 18px", flexShrink: 0 }}>
                    {tickerItems.map((it) => (
                      <span key={`${half}-${it.key}`} style={{ display: "inline-flex", alignItems: "center", gap: 10, fontSize: 13, fontWeight: 600, letterSpacing: "0.01em", color: it.strong ? "#fff" : MUT, whiteSpace: "nowrap" }}>
                        {it.ta ? <Badge team={it.ta} size={22} /> : <span style={{ width: 7, height: 7, borderRadius: 4, background: it.ca || CY, boxShadow: `0 0 10px ${it.ca || CY}` }} />}
                        {it.strong && started ? <span style={{ color: GRN }}>{LIVE_W > 24 ? "Final" : `Wk ${LIVE_W} Final`}</span> : null}
                        {it.text}
                        {it.tb ? <Badge team={it.tb} size={22} /> : it.cb ? <span style={{ width: 7, height: 7, borderRadius: 4, background: it.cb, boxShadow: `0 0 10px ${it.cb}` }} /> : null}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{ padding: "2px 2px 0" }}>{tabBody}</div>

          <div style={{ padding: "24px 6px 26px", textAlign: "center", fontSize: 12, color: DIM, fontWeight: 500, lineHeight: 1.5 }}>
            Major League Harrow · founded 1935 · 2027 is the 93rd season. The title game is the Giga Bowl. The winner receives the Kowalczyk Trophy. An IML (In Mirrored Life) canon hub, fan-made and not tied to any real league. Scores and standings are canon, simulated in real time, each game the night it's played, starting March 7, 2027. No 2027 result is shown before that game is played. Kickoff times in ET plus home local time. {SEEDS ? "The Giga Bowl venue is TBD." : "Postseason kickoff times and the Giga Bowl venue are TBD."}
          </div>
        </main>
      </div>

      <nav className="mlh-bottom" aria-label="Sections" style={{ position: "sticky", bottom: 8, zIndex: 30, margin: "10px", padding: "6px 4px", borderRadius: 24, gap: 2, background: "rgba(30,18,72,0.8)", backdropFilter: "blur(22px) saturate(170%)", WebkitBackdropFilter: "blur(22px) saturate(170%)", border: "1px solid rgba(255,255,255,0.14)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.18), 0 -10px 40px rgba(10,4,36,0.5)" }}>
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button key={t.id} className="mlh-bnav" onClick={() => go(t.id)} aria-label={t.label} aria-current={active ? "page" : undefined} style={{ color: active ? "#fff" : MUT, background: active ? "rgba(139,92,246,0.3)" : undefined }}>
              <NavIcon id={t.id} uid="b" size={28} />
              <span style={{ fontSize: 10, fontWeight: active ? 700 : 600 }}>{shortLabel[t.id]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}


