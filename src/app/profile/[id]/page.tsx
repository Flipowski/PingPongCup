import { createClient } from '@/lib/supabase/server'
import { Nav } from '@/components/nav'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { QRCodeDisplay } from '@/components/qr-code-display'
import { notFound } from 'next/navigation'
import Link from 'next/link'

const ACHIEVEMENT_LABELS: Record<string, { label: string; emoji: string }> = {
  giant_killer: { label: 'Giant Killer', emoji: '🗡️' },
  comeback_king: { label: 'Comeback King', emoji: '👑' },
  unbeatable: { label: 'Onverslaanbaar', emoji: '🛡️' },
  first_win: { label: 'Eerste overwinning', emoji: '🎉' },
  season_champion: { label: 'Seizoenskampioen', emoji: '🏆' },
  most_active: { label: 'Meest actief', emoji: '⚡' },
  hot_streak: { label: 'Hot Streak', emoji: '🔥' },
}

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: player } = await supabase
    .from('players')
    .select('*')
    .eq('id', id)
    .single()

  if (!player) notFound()

  const { data: currentPlayer } = user
    ? await supabase.from('players').select('*').eq('user_id', user.id).maybeSingle()
    : { data: null }

  // Get rank
  const { count: playersAbove } = await supabase
    .from('players')
    .select('id', { count: 'exact', head: true })
    .eq('is_active', true)
    .gt('elo_rating', player.elo_rating)
  const rank = (playersAbove ?? 0) + 1

  // Recent matches
  const { data: matches } = await supabase
    .from('matches')
    .select('*, challenger:players!challenger_id(id, display_name), challenged:players!challenged_id(id, display_name)')
    .or(`challenger_id.eq.${id},challenged_id.eq.${id}`)
    .order('played_at', { ascending: false })
    .limit(10)

  // Achievements
  const { data: achievements } = await supabase
    .from('achievements')
    .select('*')
    .eq('player_id', id)
    .order('earned_at', { ascending: false })

  // Head-to-head with current player
  let h2h = null
  if (currentPlayer && currentPlayer.id !== id) {
    const { data: h2hMatches } = await supabase
      .from('matches')
      .select('winner_id')
      .or(
        `and(challenger_id.eq.${currentPlayer.id},challenged_id.eq.${id}),and(challenger_id.eq.${id},challenged_id.eq.${currentPlayer.id})`
      )

    if (h2hMatches && h2hMatches.length > 0) {
      const myWins = h2hMatches.filter((m) => m.winner_id === currentPlayer.id).length
      const theirWins = h2hMatches.length - myWins
      h2h = { myWins, theirWins, total: h2hMatches.length }
    }
  }

  const totalGames = player.wins + player.losses
  const winRate = totalGames > 0 ? Math.round((player.wins / totalGames) * 100) : 0
  const isMe = currentPlayer?.id === player.id
  const profileUrl = `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/profile/${id}`

  return (
    <div className="min-h-screen">
      <Nav playerName={currentPlayer?.display_name} />
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        {/* Header */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-start gap-4 flex-wrap">
              <Avatar className="h-16 w-16">
                <AvatarFallback className="text-xl">
                  {player.display_name.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl font-bold">{player.display_name}</h1>
                {player.nickname && (
                  <p className="text-muted-foreground">&quot;{player.nickname}&quot;</p>
                )}
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <Badge variant="outline">#{rank}</Badge>
                  <Badge variant="secondary">{player.elo_rating} ELO</Badge>
                  {player.current_win_streak >= 3 && (
                    <Badge variant="outline" className="border-orange-500/50 text-orange-400">
                      🔥 {player.current_win_streak} streak
                    </Badge>
                  )}
                </div>
              </div>
              {/* QR Code */}
              <div className="shrink-0">
                <QRCodeDisplay url={profileUrl} playerName={player.display_name} />
              </div>
            </div>

            {/* Stats grid */}
            <div className="grid grid-cols-4 gap-4 mt-6 text-center">
              <div>
                <div className="text-2xl font-bold text-green-500">{player.wins}</div>
                <div className="text-xs text-muted-foreground">Gewonnen</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-red-500">{player.losses}</div>
                <div className="text-xs text-muted-foreground">Verloren</div>
              </div>
              <div>
                <div className="text-2xl font-bold">{winRate}%</div>
                <div className="text-xs text-muted-foreground">Win rate</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-orange-400">{player.best_win_streak}</div>
                <div className="text-xs text-muted-foreground">Best streak</div>
              </div>
            </div>

            {/* H2H */}
            {h2h && (
              <>
                <Separator className="my-4" />
                <div className="text-center">
                  <p className="text-sm text-muted-foreground mb-1">Head-to-head met jou</p>
                  <p className="font-semibold">
                    <span className="text-green-500">{h2h.myWins}W</span>
                    {' – '}
                    <span className="text-red-500">{h2h.theirWins}L</span>
                    <span className="text-muted-foreground text-sm"> ({h2h.total} games)</span>
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Achievements */}
        {achievements && achievements.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Achievements</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {achievements.map((a) => {
                  const info = ACHIEVEMENT_LABELS[a.type] ?? { label: a.type, emoji: '🏅' }
                  return (
                    <Badge key={a.id} variant="secondary" className="px-3 py-1 text-sm">
                      {info.emoji} {info.label}
                    </Badge>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Recent matches */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recente matches</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {matches && matches.length > 0 ? (
              matches.map((match) => {
                const won = match.winner_id === id
                const opponent = match.challenger_id === id ? match.challenged : match.challenger
                const myScore = match.challenger_id === id ? match.challenger_score : match.challenged_score
                const theirScore = match.challenger_id === id ? match.challenged_score : match.challenger_score

                return (
                  <div key={match.id} className="flex items-center justify-between py-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={won ? 'default' : 'destructive'}
                        className="w-8 justify-center text-xs"
                      >
                        {won ? 'W' : 'L'}
                      </Badge>
                      <Link href={`/profile/${opponent?.id}`} className="text-sm hover:underline">
                        vs {opponent?.display_name}
                      </Link>
                    </div>
                    <div className="flex items-center gap-3 text-sm">
                      <span className="font-mono">{myScore} – {theirScore}</span>
                      <span className={`text-xs font-medium ${won ? 'text-green-500' : 'text-red-500'}`}>
                        {won ? `+${match.elo_change}` : `-${match.elo_change}`}
                      </span>
                    </div>
                  </div>
                )
              })
            ) : (
              <p className="text-sm text-muted-foreground">Nog geen matches gespeeld.</p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
