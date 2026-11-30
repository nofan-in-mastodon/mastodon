export interface ApiReactionEmojiJSON {
  name: string;
  url?: string;
  static_url?: string;
}

export interface ApiStatusReactionJSON extends ApiReactionEmojiJSON {
  count: number;
  me?: boolean;
  match?: boolean;
}
