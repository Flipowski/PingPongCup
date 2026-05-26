import { createClient } from '@/lib/supabase/server'
import { Nav } from '@/components/nav'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import Link from 'next/link'
import { createChallenge } from '@/app/actions'
import { Button } from '@/components/ui/button'

function RankChange({ change }: { change: number | null }) {
  if (change === null) return <span className="text-muted-foreground text-xs">nieuw</span>
  if (change === 0) return <span className="text-muted-foreground text-xs">—</span>
  if (change > 0) return <span className="text-green-500 text-xs font-medium">↑{change}</span>
  return <span className="text-red-500 text-xs font-medium">↓{Math.abs(change)}</span>
}

function StreakBadge({ streak }: { streak: number }) {
  if (streak < 3) return null
  const emoji = streak >= 10 ? '🔥🔥' : streak >= 5 ? '🔥' : '✨'
  return (
    <Badge variant="outline" className="text-xs px-1.5 py-0 border-orange-500/50 text-orange-400">
      {emoji} {streak}
    </Badge>
  )
}

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: currentPlayer } = user
    ? await supabase.from('players').select('*').eq('user_id', user.id).maybeSingle()
    : { data: null }

  const { data: players } = await supabase
    .from('players')
    .select('*')
    .eq('is_active', true)
    .order('elo_rating', { ascending: false })
    .limit(30)

  const { data: season } = await supabase
    .from('seasons')
    .select('*')
    .eq('is_active', true)
    .maybeSingle()

  // Get yesterday's snapshots for rank change
  const { data: snapshots } = season
    ? await supabase
        .from('rank_snapshots')
        .select('player_id, rank')
        .eq('season_id', season.id)
        .eq('snapshot_date', new Date(Date.now() - 86400000).toISOString().split('T')[0])
    : { data: null }

  const snapshotMap = new Map(snapshots?.map((s) => [s.player_id, s.rank]))

  const leaderboard = (players ?? []).map((p, i) => {
    const rank = i + 1
    const prevRank = snapshotMap.get(p.id) ?? null
    const rankChange = prevRank ? prevRank - rank : null
    return { ...p, rank, rankChange }
  })

  async function handleChallenge(formData: FormData) {
    'use server'
    const challengedId = formData.get('challengedId') as string
    await createChallenge(challengedId)
  }

  return (
    <div className="min-h-screen">
      <Nav playerName={currentPlayer?.display_name} />
      <main className="max-w-3xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">🏆 Ranking</h1>
            {season && (
              <p className="text-sm text-muted-foreground">
                {season.name} · Top 30
              </p>
            )}
          </div>
          {currentPlayer && (
            <Link href={`/profile/${currentPlayer.id}`}>
              <Button variant="outline" size="sm">Mijn profiel</Button>
            </Link>
          )}
        </div>

        <div className="space-y-1">
          {leaderboard.map((player) => {
            const totalGames = player.wins + player.losses
            const winRate = totalGames > 0 ? Math.round(player.wins / totalGames * 100) : 0
            const isMe = player.id === currentPlayer?.id
            const canChallenge = currentPlayer && !isMe && player.elo_rating > (currentPlayer?.elo_rating ?? 0)

            return (
              <div
                key={player.id}
                className={`flex items-center gap-3 p-3 rounded-lg transition-colors ${
                  isMe ? 'bg-primary/10 border border-primary/30' : 'hover:bg-accent/50'
                }`}
              >
                {/* Rank */}
                <div className="w-8 text-center shrink-0">
                  {player.rank === 1 ? (
                    <span className="text-xl">🥇</span>
                  ) : player.rank === 2 ? (
                    <span className="text-xl">🥈</span>
                  ) : player.rank === 3 ? (
                    <span className="text-xl">🥉</span>
                  ) : (
                    <span className="text-sm font-mono font-medium text-muted-foreground">
                      #{player.rank}
                    </span>
                  )}
                </div>

                {/* Rank change */}
                <div className="w-6 shrink-0">
                  <RankChange change={player.rankChange} />
                </div>

                {/* Avatar */}
                <Avatar className="h-9 w-9 shrink-0">
                  <AvatarFallback className="text-sm">
                    {player.display_name.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>

                {/* Name & badges */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link
                      href={`/profile/${player.id}`}
                      className="font-medium hover:underline truncate"
                    >
                      {player.display_name}
                      {player.nickname && (
                        <span className="text-muted-foreground font-normal"> &quot;{player.nickname}&quot;</span>
                      )}
                    </Link>
                    <StreakBadge streak={player.current_win_streak} />
                    {isMe && <Badge variant="secondary" className="text-xs">jij</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {player.wins}W {player.losses}L · {winRate}% · {totalGames} games
                  </div>
                </div>

                {/* ELO */}
                <div className="text-right shrink-0">
                  <div className="font-mono font-semibold">{player.elo_rating}</div>
                  <div className="text-xs text-muted-foreground">ELO</div>
                </div>

                {/* Challenge button */}
                {canChallenge && (
                  <form action={handleChallenge}>
                    <input type="hidden" name="challengedId" value={player.id} />
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      className="shrink-0 border-orange-500/50 text-orange-400 hover:bg-orange-500/10"
                    >
                      ⚔️
                    </Button>
                  </form>
                )}
              </div>
            )
          })}

          {leaderboard.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <div className="text-4xl mb-2">🏓</div>
              <p>Nog geen spelers. Vraag de admin om spelers toe te voegen.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
