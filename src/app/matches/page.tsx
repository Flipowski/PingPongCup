import { createClient } from '@/lib/supabase/server'
import { Nav } from '@/components/nav'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import Link from 'next/link'
import { formatDistanceToNow } from 'date-fns'
import { nl } from 'date-fns/locale'

export default async function MatchesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const { data: currentPlayer } = user
    ? await supabase.from('players').select('*').eq('user_id', user.id).maybeSingle()
    : { data: null }

  const { data: matches } = await supabase
    .from('matches')
    .select('*, challenger:players!challenger_id(id, display_name), challenged:players!challenged_id(id, display_name), winner:players!winner_id(id, display_name)')
    .order('played_at', { ascending: false })
    .limit(50)

  return (
    <div className="min-h-screen">
      <Nav playerName={currentPlayer?.display_name} />
      <main className="max-w-3xl mx-auto px-4 py-6">
        <h1 className="text-2xl font-bold mb-6">📋 Alle matches</h1>

        <div className="space-y-2">
          {matches && matches.length > 0 ? (
            matches.map((match) => {
              const playedAgo = formatDistanceToNow(new Date(match.played_at), {
                locale: nl,
                addSuffix: true,
              })
              const isMyMatch =
                match.challenger_id === currentPlayer?.id ||
                match.challenged_id === currentPlayer?.id
              const iWon = match.winner_id === currentPlayer?.id

              return (
                <div
                  key={match.id}
                  className={`flex items-center gap-3 p-3 rounded-lg ${
                    isMyMatch
                      ? iWon
                        ? 'bg-green-500/5 border border-green-500/20'
                        : 'bg-red-500/5 border border-red-500/20'
                      : 'bg-accent/20'
                  }`}
                >
                  {/* Players */}
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Avatar className="h-7 w-7">
                        <AvatarFallback className="text-xs">
                          {match.challenger?.display_name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <Link
                        href={`/profile/${match.challenger_id}`}
                        className={`text-sm hover:underline font-medium ${
                          match.winner_id === match.challenger_id ? '' : 'text-muted-foreground'
                        }`}
                      >
                        {match.challenger?.display_name}
                      </Link>
                    </div>
                    <span className="text-muted-foreground text-sm font-mono">
                      {match.challenger_score}–{match.challenged_score}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/profile/${match.challenged_id}`}
                        className={`text-sm hover:underline font-medium ${
                          match.winner_id === match.challenged_id ? '' : 'text-muted-foreground'
                        }`}
                      >
                        {match.challenged?.display_name}
                      </Link>
                      <Avatar className="h-7 w-7">
                        <AvatarFallback className="text-xs">
                          {match.challenged?.display_name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </div>
                  </div>

                  {/* Right side */}
                  <div className="flex items-center gap-2 shrink-0">
                    {isMyMatch && (
                      <Badge variant={iWon ? 'default' : 'destructive'} className="text-xs">
                        {iWon ? '+' : '-'}{match.elo_change}
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground hidden sm:block">{playedAgo}</span>
                  </div>
                </div>
              )
            })
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <div className="text-4xl mb-2">🏓</div>
              <p>Nog geen matches gespeeld.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
