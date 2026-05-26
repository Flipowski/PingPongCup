'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Nav } from '@/components/nav'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

export default function AdminPage() {
  const [players, setPlayers] = useState<{ id: string; display_name: string; elo_rating: number; wins: number; losses: number }[]>([])
  const [displayName, setDisplayName] = useState('')
  const [nickname, setNickname] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [playerName, setPlayerName] = useState<string | undefined>()

  useEffect(() => {
    loadPlayers()
  }, [])

  async function loadPlayers() {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: p } = await supabase.from('players').select('display_name').eq('user_id', user.id).maybeSingle()
      setPlayerName(p?.display_name)
    }
    const { data } = await supabase.from('players').select('id, display_name, elo_rating, wins, losses').order('elo_rating', { ascending: false })
    if (data) setPlayers(data)
  }

  async function addPlayer(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(null)

    const supabase = createClient()
    const { error } = await supabase.from('players').insert({
      display_name: displayName.trim(),
      nickname: nickname.trim() || null,
    })

    if (error) {
      setError(error.message)
    } else {
      setSuccess(`${displayName} toegevoegd!`)
      setDisplayName('')
      setNickname('')
      loadPlayers()
    }
    setLoading(false)
  }

  async function toggleActive(playerId: string, currentActive: boolean) {
    const supabase = createClient()
    await supabase.from('players').update({ is_active: !currentActive }).eq('id', playerId)
    loadPlayers()
  }

  return (
    <div className="min-h-screen">
      <Nav playerName={playerName} />
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6">
        <h1 className="text-2xl font-bold">⚙️ Admin</h1>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Speler toevoegen</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={addPlayer} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>Naam *</Label>
                  <Input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Jan de Boer"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label>Bijnaam</Label>
                  <Input
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="The Destroyer"
                  />
                </div>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              {success && <p className="text-sm text-green-500">{success}</p>}
              <Button type="submit" disabled={loading}>
                {loading ? 'Toevoegen...' : 'Speler toevoegen'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Alle spelers ({players.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {players.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-1">
                <div>
                  <span className="font-medium text-sm">{p.display_name}</span>
                  <span className="text-xs text-muted-foreground ml-2">
                    {p.elo_rating} ELO · {p.wins}W {p.losses}L
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className="font-mono text-xs">{p.id.slice(0, 8)}</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
