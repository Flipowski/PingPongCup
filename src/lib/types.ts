export type Player = {
  id: string
  user_id: string | null
  display_name: string
  nickname: string | null
  avatar_url: string | null
  elo_rating: number
  wins: number
  losses: number
  current_win_streak: number
  best_win_streak: number
  is_active: boolean
  created_at: string
}

export type Season = {
  id: string
  name: string
  start_date: string
  end_date: string
  is_active: boolean
  created_at: string
}

export type SeasonRanking = {
  id: string
  season_id: string
  player_id: string
  final_rank: number
  final_elo: number
  wins: number
  losses: number
  player?: Player
  season?: Season
}

export type Match = {
  id: string
  season_id: string
  challenger_id: string
  challenged_id: string
  winner_id: string
  challenger_score: number
  challenged_score: number
  elo_change: number
  notes: string | null
  played_at: string
  created_at: string
  challenger?: Player
  challenged?: Player
  winner?: Player
}

export type Challenge = {
  id: string
  season_id: string
  challenger_id: string
  challenged_id: string
  status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'completed'
  created_at: string
  expires_at: string
  accepted_at: string | null
  challenger?: Player
  challenged?: Player
}

export type AchievementType =
  | 'giant_killer'
  | 'comeback_king'
  | 'unbeatable'
  | 'first_win'
  | 'season_champion'
  | 'most_active'
  | 'nemesis'
  | 'hot_streak'

export type Achievement = {
  id: string
  player_id: string
  type: AchievementType
  metadata: Record<string, unknown>
  earned_at: string
}

export type LeaderboardEntry = Player & {
  rank: number
  previous_rank: number | null
  rank_change: number | null
  total_games: number
  win_rate: number
}
