export const GRADES = ["1年", "2年", "3年", "4年", "修士1年", "修士2年", "OB", "その他"] as const;
export const CAMPUSES = ["日吉", "三田", "SFC", "矢上", "その他"] as const;
export const PLAN_TYPES = ["登山", "沢登り", "洞窟", "雪山", "クライミング", "カヌー・川", "その他"] as const;
export const PLAN_STATUS = ["計画中", "確定", "実施中", "完了", "中止"] as const;
export const GEAR_CATS = ["ロープ・登攀具", "洞窟装備", "テント・幕営", "炊事", "照明", "救急・安全", "計測・ナビ", "その他"] as const;
export const GEAR_STATUS = ["使用可", "貸出中", "要点検", "修理中", "廃棄"] as const;
export const DEFAULT_NAME = "名無しの探検部員";

export type Profile = {
  uid: string;
  name: string;
  grade: string;
  campus: string;
  createdAt: number;
  updatedAt?: number;
  lastReadAt?: number;
};

/**
 * A photo stored in Firestore (no Cloud Storage, so the free plan is enough).
 * `thumb` is a small JPEG data URL kept inline for lists; the full-size
 * picture lives in images/{id} and is loaded only when it is shown.
 */
export type Image = { id: string; thumb: string };

export type Participant = { uid?: string; name: string; role: string; grade?: string; campus?: string };
export type PlanGear = { gearId: string; name: string; qty: number };
export type Section = { title: string; body: string; img?: Image | null };

export type Plan = {
  id: string;
  title: string;
  type: string;
  status: string;
  area: string;
  start: string; // datetime-local, local time
  end: string;
  returnBy: string;
  leader: string;
  memo: string;
  participants: Participant[];
  gear: PlanGear[];
  personal: string[];
  sections: Section[];
  report?: { returnedAt: string; by: string } | null;
  gearIds?: string[]; // ids from `gear`, so a gear page can find the plans that use it
  createdBy?: string;
  createdAt?: number;
  updatedAt?: number;
};

export type GearLog = { date: string; text: string; by: string; at: number };

export type Gear = {
  id: string;
  name: string;
  category: string;
  qty: number;
  unit: string;
  location: string;
  owner: string;
  status: string;
  borrower: string;
  purchasedAt: string;
  inspectedAt: string;
  nextInspect: string;
  notes: string;
  photos: Image[];
  log?: GearLog[];
  createdAt?: number;
  updatedAt?: number;
};

export type Thread = { id: string; title: string; createdAt: number; lastAt: number; count: number; uid: string };

export type Post = {
  id: string;
  name: string;
  body: string;
  at: number;
  uid: string;
  idh: string;
  img?: Image | null;
  deleted?: boolean;
};

export type Notice = {
  id: string;
  type: "member" | "join" | "plan" | "thread";
  actorUid: string;
  text: string;
  link: string;
  createdAt: number;
};

export const PLAN_FIELDS = [
  "title", "type", "status", "area", "start", "end", "returnBy", "leader", "memo",
  "participants", "gear", "personal", "sections",
] as const;
export const GEAR_FIELDS = [
  "name", "category", "qty", "unit", "location", "owner", "status", "borrower",
  "purchasedAt", "inspectedAt", "nextInspect", "notes", "photos",
] as const;

export type PlanDraft = Omit<Plan, "id" | "report" | "gearIds" | "createdBy" | "createdAt" | "updatedAt">;
export type GearDraft = Omit<Gear, "id" | "log" | "createdAt" | "updatedAt">;

export function blankPlan(p?: Profile | null): PlanDraft {
  return {
    title: "", type: "登山", status: "計画中", area: "", start: "", end: "", returnBy: "",
    leader: p?.name ?? "", memo: "",
    participants: p ? [{ uid: p.uid, name: p.name, role: "L" }] : [],
    gear: [], personal: [], sections: [],
  };
}

export function blankGear(): GearDraft {
  return {
    name: "", category: GEAR_CATS[0], qty: 1, unit: "", location: "", owner: "部", status: "使用可",
    borrower: "", purchasedAt: "", inspectedAt: "", nextInspect: "", notes: "", photos: [],
  };
}

export const SECTION_TEMPLATES: Record<string, string> = {
  行程表: "1日目：\n2日目：\n予備日：",
  "地図・ルート": "ルート概要：\nコースタイム：\n危険箇所：\n（地図の写真やスクリーンショットを下で添付できます）",
  リスクと対策: "想定されるリスク：\n対策：\n撤退基準（天候・時刻・体調）：",
  緊急連絡体制:
    "留守本部（氏名）：\n留守本部の連絡先：\n定時連絡の時刻：\n下山連絡の期限を過ぎた場合の対応：\n登山届・入洞届の提出先：\n最寄りの警察署・病院：\n緊急通報：警察 110 ／ 消防・救急 119",
  エスケープルート: "",
  食料計画: "朝：\n昼：\n夕：\n非常食：",
  会計: "交通費：\n宿泊・入山料：\n食費：\n一人あたり：",
};

export const PERSONAL_BASE = [
  "ヘッドランプ・予備電池", "雨具（上下）", "防寒着", "地図・コンパス", "行動食・非常食", "水（1L以上）",
  "救急セット・常備薬", "健康保険証（コピー）", "携帯電話・モバイルバッテリー", "ゴミ袋",
];
export const PERSONAL_EXTRA: Record<string, string[]> = {
  洞窟: ["ヘルメット", "予備ライト（計2灯以上）", "つなぎ", "長靴", "軍手・ゴム手袋", "着替え一式"],
  沢登り: ["沢靴", "ハーネス", "ヘルメット", "着替え（防水袋入り）"],
  雪山: ["冬靴", "アイゼン", "ピッケル", "ゴーグル", "オーバーグローブ"],
  登山: ["登山靴", "ザックカバー"],
  クライミング: ["ハーネス", "クライミングシューズ", "ヘルメット", "チョーク"],
  "カヌー・川": ["ライフジャケット", "濡れてもよい服", "着替え"],
};
