'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { newRatings } from '@/lib/elo'

export async function createChallenge(challengedId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Niet ingelogd' }

  const { data: challenger } = await supabase
    .from('players')
    .select('id')
    .eq('user_id', user.id)
    .single()
  if (!challenger) return { error: 'Speler niet gevonden' }

  // Check no active challenge between these players already
  const { data: existing } = await supabase
    .from('challenges')
    .select('id')
    .eq('challenger_id', challenger.id)
    .eq('challenged_id', challengedId)
    .in('status', ['pending', 'accepted'])
    .maybeSingle()
  if (existing) return { error: 'Er is al een actieve challenge' }

  const { data: season } = await supabase
    .from('seasons')
    .select('id')
    .eq('is_active', true)
    .single()
  if (!season) return { error: 'Geen actief seizoen' }

  const { error } = await supabase.from('challenges').insert({
    season_id: season.id,
    challenger_id: challenger.id,
    challenged_id: challengedId,
  })

  if (error) return { error: error.message }
  revalidatePath('/challenges')
  return { success: true }
}

export async function respondToChallenge(challengeId: string, accept: boolean) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Niet ingelogd' }

  const status = accept ? 'accepted' : 'rejected'
  const { error } = await supabase
    .from('challenges')
    .update({ status, accepted_at: accept ? new Date().toISOString() : null })
    .eq('id', challengeId)

  if (error) return { error: error.message }
  revalidatePath('/challenges')
  return { success: true }
}

export async function recordMatch(
  challengeId: string,
  challengerScore: number,
  challengedScore: number,
  notes: string
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Niet ingelogd' }

  const { data: challenge } = await supabase
    .from('challenges')
    .select('*, challenger:players!challenger_id(*), challenged:players!challenged_id(*)')
    .eq('id', challengeId)
    .single()
  if (!challenge) return { error: 'Challenge niet gevonden' }
  if (challenge.status !== 'accepted') return { error: 'Challenge niet geaccepteerd' }

  const challengerWon = challengerScore > challengedScore
  const winner = challengerWon ? challenge.challenger : challenge.challenged
  const loser = challengerWon ? challenge.challenged : challenge.challenger

  const { eloChange, newWinnerRating, newLoserRating } = newRatings(
    winner.elo_rating,
    loser.elo_rating
  )

  const { data: season } = await supabase
    .from('seasons')
    .select('id')
    .eq('is_active', true)
    .single()
  if (!season) return { error: 'Geen actief seizoen' }

  const { error: matchError } = await supabase.from('matches').insert({
    season_id: season.id,
    challenger_id: challenge.challenger_id,
    challenged_id: challenge.challenged_id,
    winner_id: winner.id,
    challenger_score: challengerScore,
    challenged_score: challengedScore,
    elo_change: eloChange,
    notes: notes || null,
  })
  if (matchError) return { error: matchError.message }

  // Update winner stats
  await supabase.from('players').update({
    elo_rating: newWinnerRating,
    wins: winner.wins + 1,
    current_win_streak: winner.current_win_streak + 1,
    best_win_streak: Math.max(winner.best_win_streak, winner.current_win_streak + 1),
  }).eq('id', winner.id)

  // Update loser stats
  await supabase.from('players').update({
    elo_rating: newLoserRating,
    losses: loser.losses + 1,
    current_win_streak: 0,
  }).eq('id', loser.id)

  // Close challenge
  await supabase.from('challenges').update({ status: 'completed' }).eq('id', challengeId)

  revalidatePath('/dashboard')
  revalidatePath('/challenges')
  revalidatePath('/matches')
  return { success: true }
}
