import { createClient } from '@/lib/supabase/server'
import { Nav } from '@/components/nav'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import Link from 'next/link'
import { format } from 'date-fns'
import { nl } from 'date-fns/locale'

export default async function SeasonsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: currentPlayer } = user
    ? await supabase.from('players').select('*').eq('user_id', user.id).maybeSingle()
    : { data: null }

  const { data: seasons } = await supabase
    .from('seasons')
    .select('*')
    .order('start_date', { ascending: false })

  const seasonRankings: Record<string, { player: { id: string; display_name: string }; final_rank: number; final_elo: number; wins: number; losses: number }[]> = {}

  if (seasons) {
    for (const season of seasons.filter((s) => !s.is_active)) {
      const { data: rankings } = await supabase
        .from('season_rankings')
        .select('*, player:players(id, display_name)')
        .eq('season_id', season.id)
        .order('final_rank', { ascending: true })
        .limit(10)
      if (rankings) seasonRankings[season.id] = rankings as typeof seasonRankings[string]
    }
  }

  return (
    <div className="min-h-screen">
      <Nav playerName={currentPlayer?.display_name} />
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <h1 className="text-2xl font-bold">🎖️ Seizoenen</h1>

        {seasons?.map((season) => {
          const startFmt = format(new Date(season.start_date), 'd MMM yyyy', { locale: nl })
          const endFmt = format(new Date(season.end_date), 'd MMM yyyy', { locale: nl })
          const rankings = seasonRankings[season.id] ?? []

          return (
            <Card key={season.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">{season.name}</CardTitle>
                  {season.is_active ? (
                    <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
                      Actief
                    </Badge>
                  ) : (
                    <Badge variant="secondary">Afgelopen</Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">{startFmt} – {endFmt}</p>
              </CardHeader>
              <CardContent>
                {season.is_active ? (
                  <div className="text-center py-4">
                    <p className="text-muted-foreground text-sm">
                      Seizoen loopt nog. Bekijk de <Link href="/dashboard" className="text-primary hover:underline">huidige ranking</Link>.
                    </p>
                  </div>
                ) : rankings.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Geen eindstand beschikbaar.</p>
                ) : (
                  <div className="space-y-2">
                    {/* Champion highlight */}
                    {rankings[0] && (
                      <div className="flex items-center gap-3 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20 mb-4">
                        <span className="text-2xl">🏆</span>
                        <Avatar className="h-10 w-10">
                          <AvatarFallback>
                            {rankings[0].player?.display_name.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-semibold">
                            <Link href={`/profile/${rankings[0].player?.id}`} className="hover:underline">
                              {rankings[0].player?.display_name}
                            </Link>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Seizoenskampioen · {rankings[0].final_elo} ELO · {rankings[0].wins}W {rankings[0].losses}L
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Rest of top 10 */}
                    {rankings.slice(1).map((r) => (
                      <div key={r.player?.id} className="flex items-center justify-between py-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-mono text-muted-foreground w-6">#{r.final_rank}</span>
                          <Avatar className="h-7 w-7">
                            <AvatarFallback className="text-xs">
                              {r.player?.display_name.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <Link href={`/profile/${r.player?.id}`} className="text-sm hover:underline">
                            {r.player?.display_name}
                          </Link>
                        </div>
                        <div className="flex items-center gap-3 text-sm text-muted-foreground">
                          <span>{r.wins}W {r.losses}L</span>
                          <span className="font-mono">{r.final_elo}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}

        {(!seasons || seasons.length === 0) && (
          <div className="text-center py-12 text-muted-foreground">
            <div className="text-4xl mb-2">📅</div>
            <p>Nog geen seizoenen.</p>
          </div>
        )}
      </main>
    </div>
  )
}
