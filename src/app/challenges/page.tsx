import { createClient } from '@/lib/supabase/server'
import { Nav } from '@/components/nav'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { respondToChallenge } from '@/app/actions'
import { formatDistanceToNow } from 'date-fns'
import { nl } from 'date-fns/locale'
import Link from 'next/link'

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Wacht op reactie', color: 'bg-yellow-500/20 text-yellow-400' },
  accepted: { label: 'Geaccepteerd', color: 'bg-green-500/20 text-green-400' },
  rejected: { label: 'Afgewezen', color: 'bg-red-500/20 text-red-400' },
  expired: { label: 'Verlopen', color: 'bg-slate-500/20 text-slate-400' },
  completed: { label: 'Gespeeld', color: 'bg-blue-500/20 text-blue-400' },
}

export default async function ChallengesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: currentPlayer } = user
    ? await supabase.from('players').select('*').eq('user_id', user.id).maybeSingle()
    : { data: null }

  const { data: challenges } = currentPlayer
    ? await supabase
        .from('challenges')
        .select('*, challenger:players!challenger_id(*), challenged:players!challenged_id(*)')
        .or(`challenger_id.eq.${currentPlayer.id},challenged_id.eq.${currentPlayer.id}`)
        .order('created_at', { ascending: false })
        .limit(50)
    : { data: null }

  const active = challenges?.filter((c) => ['pending', 'accepted'].includes(c.status)) ?? []
  const history = challenges?.filter((c) => !['pending', 'accepted'].includes(c.status)) ?? []

  return (
    <div className="min-h-screen">
      <Nav playerName={currentPlayer?.display_name} />
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <h1 className="text-2xl font-bold">⚔️ Challenges</h1>

        {!currentPlayer && (
          <p className="text-muted-foreground">
            Je hebt nog geen spelersprofiel. Vraag de admin om je toe te voegen.
          </p>
        )}

        {/* Active */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Actief ({active.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {active.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Geen actieve challenges. Daag iemand boven je uit via de ranking!
              </p>
            )}
            {active.map((challenge) => {
              const isChallenger = challenge.challenger_id === currentPlayer?.id
              const opponent = isChallenger ? challenge.challenged : challenge.challenger
              const isPendingForMe = !isChallenger && challenge.status === 'pending'
              const isAccepted = challenge.status === 'accepted'
              const statusInfo = STATUS_LABELS[challenge.status]

              const expiresIn = formatDistanceToNow(new Date(challenge.expires_at), {
                locale: nl,
                addSuffix: true,
              })

              return (
                <div key={challenge.id} className="flex items-center gap-3 p-3 rounded-lg bg-accent/30">
                  <Avatar className="h-9 w-9 shrink-0">
                    <AvatarFallback className="text-sm">
                      {opponent?.display_name.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium">
                        {isChallenger ? 'Jij' : <Link href={`/profile/${challenge.challenger_id}`} className="hover:underline">{challenge.challenger?.display_name}</Link>}
                        {' '}⚔️{' '}
                        {!isChallenger ? 'Jij' : <Link href={`/profile/${challenge.challenged_id}`} className="hover:underline">{challenge.challenged?.display_name}</Link>}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${statusInfo.color}`}>
                        {statusInfo.label}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">Verloopt {expiresIn}</p>
                  </div>

                  {/* Actions */}
                  {isPendingForMe && (
                    <div className="flex gap-2 shrink-0">
                      <form action={async () => { 'use server'; await respondToChallenge(challenge.id, true) }}>
                        <Button size="sm" variant="default">Accepteer</Button>
                      </form>
                      <form action={async () => { 'use server'; await respondToChallenge(challenge.id, false) }}>
                        <Button size="sm" variant="outline">Weiger</Button>
                      </form>
                    </div>
                  )}

                  {isAccepted && (
                    <Link href={`/matches/record/${challenge.id}`} className="shrink-0">
                      <Button size="sm" variant="default">🏓 Gespeeld?</Button>
                    </Link>
                  )}
                </div>
              )
            })}
          </CardContent>
        </Card>

        {/* History */}
        {history.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Geschiedenis</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {history.map((challenge) => {
                const isChallenger = challenge.challenger_id === currentPlayer?.id
                const opponent = isChallenger ? challenge.challenged : challenge.challenger
                const statusInfo = STATUS_LABELS[challenge.status]

                return (
                  <div key={challenge.id} className="flex items-center justify-between py-1">
                    <div className="flex items-center gap-2">
                      <Avatar className="h-7 w-7">
                        <AvatarFallback className="text-xs">
                          {opponent?.display_name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm">
                        vs{' '}
                        <Link href={`/profile/${opponent?.id}`} className="hover:underline">
                          {opponent?.display_name}
                        </Link>
                      </span>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${statusInfo.color}`}>
                      {statusInfo.label}
                    </span>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}
