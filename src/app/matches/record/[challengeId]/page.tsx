'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { recordMatch } from '@/app/actions'
import { Nav } from '@/components/nav'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

export default function RecordMatchPage() {
  const params = useParams()
  const router = useRouter()
  const challengeId = params.challengeId as string

  const [challenge, setChallenge] = useState<{
    challenger: { id: string; display_name: string; elo_rating: number }
    challenged: { id: string; display_name: string; elo_rating: number }
  } | null>(null)
  const [challengerScore, setChallengerScore] = useState('')
  const [challengedScore, setChallengedScore] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [playerName, setPlayerName] = useState<string | undefined>()

  useEffect(() => {
    async function load() {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: p } = await supabase.from('players').select('display_name').eq('user_id', user.id).maybeSingle()
        setPlayerName(p?.display_name)
      }
      const { data } = await supabase
        .from('challenges')
        .select('*, challenger:players!challenger_id(id, display_name, elo_rating), challenged:players!challenged_id(id, display_name, elo_rating)')
        .eq('id', challengeId)
        .single()
      setChallenge(data)
    }
    load()
  }, [challengeId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const cScore = parseInt(challengerScore)
    const dScore = parseInt(challengedScore)

    if (isNaN(cScore) || isNaN(dScore) || cScore < 0 || dScore < 0) {
      setError('Vul geldige scores in')
      setLoading(false)
      return
    }
    if (cScore === dScore) {
      setError('Er kan geen gelijkspel zijn')
      setLoading(false)
      return
    }

    const result = await recordMatch(challengeId, cScore, dScore, notes)
    if (result.error) {
      setError(result.error)
    } else {
      router.push('/dashboard')
    }
    setLoading(false)
  }

  if (!challenge) {
    return (
      <div className="min-h-screen">
        <Nav playerName={playerName} />
        <div className="flex items-center justify-center pt-20">
          <p className="text-muted-foreground">Laden...</p>
        </div>
      </div>
    )
  }

  const { challenger, challenged } = challenge
  const cScore = parseInt(challengerScore) || 0
  const dScore = parseInt(challengedScore) || 0
  const winner = cScore > dScore ? challenger : dScore > cScore ? challenged : null

  return (
    <div className="min-h-screen">
      <Nav playerName={playerName} />
      <main className="max-w-md mx-auto px-4 py-6">
        <h1 className="text-2xl font-bold mb-6">🏓 Match registreren</h1>

        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between gap-4">
              <div className="text-center flex-1">
                <Avatar className="h-12 w-12 mx-auto mb-2">
                  <AvatarFallback>{challenger.display_name.slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <p className="font-medium text-sm">{challenger.display_name}</p>
                <p className="text-xs text-muted-foreground">{challenger.elo_rating} ELO</p>
              </div>
              <div className="text-2xl font-bold text-muted-foreground">vs</div>
              <div className="text-center flex-1">
                <Avatar className="h-12 w-12 mx-auto mb-2">
                  <AvatarFallback>{challenged.display_name.slice(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <p className="font-medium text-sm">{challenged.display_name}</p>
                <p className="text-xs text-muted-foreground">{challenged.elo_rating} ELO</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Score invoeren</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>{challenger.display_name}</Label>
                  <Input
                    type="number"
                    min="0"
                    max="99"
                    placeholder="0"
                    value={challengerScore}
                    onChange={(e) => setChallengerScore(e.target.value)}
                    className="text-center text-xl font-bold h-14"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>{challenged.display_name}</Label>
                  <Input
                    type="number"
                    min="0"
                    max="99"
                    placeholder="0"
                    value={challengedScore}
                    onChange={(e) => setChallengedScore(e.target.value)}
                    className="text-center text-xl font-bold h-14"
                    required
                  />
                </div>
              </div>

              {winner && (
                <div className="text-center p-3 bg-green-500/10 rounded-lg border border-green-500/30">
                  <p className="text-sm text-green-400 font-medium">🏆 {winner.display_name} wint!</p>
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="notes">Notitie (optioneel)</Label>
                <Input
                  id="notes"
                  placeholder="Geweldige rally, 3 sets..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {error && <p className="text-sm text-destructive text-center">{error}</p>}

          <Button type="submit" className="w-full" disabled={loading || !winner}>
            {loading ? 'Opslaan...' : 'Match opslaan'}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => router.back()}
          >
            Annuleren
          </Button>
        </form>
      </main>
    </div>
  )
}
