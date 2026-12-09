export type ArtFrame = string | {
  text: string;
  color: string;
  palette?: Record<string, string>;
};

export type PieceParameters = Record<string, string | number>;

export type PieceParameter = {
  label?: string;
  type?: "number" | "text";
  default: string | number;
  min?: number;
  max?: number;
};

export type ArtPiece = {
  slug: string;
  name: string;
  category: string;
  note: string;
  tags: string[];
  cols: number;
  rows: number;
  fps: number;
  palette?: Record<string, string>;
  params?: Record<string, PieceParameter>;
  cell?: string;
  dots?: Record<string, unknown>;
  still?: boolean;
};

export type PieceModule = {
  meta: ArtPiece;
  default: (parameters?: PieceParameters) => (time: number) => ArtFrame;
};
