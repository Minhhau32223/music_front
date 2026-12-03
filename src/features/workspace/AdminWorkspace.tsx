import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { workspaceApi } from './api'
import { moderationQuery, useWorkspaceMutation } from './queries'
import { WorkspaceError, WorkspaceState } from './components'
import { statusLabel } from './types'
import type { ArtistApplication, ArtistContent, ReviewKind } from './types'

type ReviewItem = ArtistApplication | ArtistContent
function ReviewQueue({ kind }: { kind: ReviewKind }) {
  const query = useQuery(moderationQuery(kind))
  const [filter, setFilter] = useState('pending')
  const [decision, setDecision] = useState<{
    item: ReviewItem
    action: 'approve' | 'reject' | 'disable'
  } | null>(null)
  const mutation = useWorkspaceMutation(
    ({
      id,
      action,
      reason,
    }: {
      id: number
      action: 'approve' | 'reject' | 'disable'
      reason?: string
    }) => workspaceApi.review(kind, id, action, reason),
    'admin',
  )
  const items = (query.data ?? []).filter((item) => {
    if (filter === 'all') return true
    if (filter === 'pending') return ['PENDING', 'PENDING_REVIEW'].includes(item.status)
    if (filter === 'approved') return ['APPROVED', 'PUBLISHED'].includes(item.status)
    if (filter === 'rejected') return item.status === 'REJECTED'
    return item.status === 'DISABLED'
  })
  return (
    <section>
      <h2>
        {kind === 'artist-applications'
          ? 'Artist applications'
          : kind === 'songs'
            ? 'Songs'
            : 'Albums'}
      </h2>
      <label className="field">
        Status
        <select value={filter} onChange={(event) => setFilter(event.target.value)}>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          {kind !== 'artist-applications' && <option value="disabled">Disabled</option>}
          <option value="all">All statuses</option>
        </select>
      </label>
      <WorkspaceState
        pending={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      />
      {query.isSuccess && !items.length && <p>No items found.</p>}
      <div className="workspace-table">
        <table>
          <caption>
            {kind === 'artist-applications' ? 'Applications' : 'Content'} moderation
          </caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Status</th>
              <th scope="col">Details</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <th scope="row">{'artistName' in item ? item.artistName : item.name}</th>
                <td>{statusLabel[item.status]}</td>
                <td>
                  {'bio' in item ? (
                    <>
                      {'profileImage' in item && (
                        <img src={item.profileImage} alt={`${item.artistName} profile`} width={64} height={64} style={{ objectFit: 'cover', borderRadius: 8 }} />
                      )}
                      <p>{item.bio}</p>
                    </>
                  ) : `Artist #${item.artistId}`}
                  {item.rejectionReason && <p>{item.rejectionReason}</p>}
                  {'lyrics' in item && item.lyrics && (
                    <details>
                      <summary>Lyrics</summary>
                      <p style={{ whiteSpace: 'pre-wrap' }}>{item.lyrics}</p>
                    </details>
                  )}
                </td>
                <td>
                  {['PENDING', 'PENDING_REVIEW'].includes(item.status) && (
                    <>
                      <Button
                        size="sm"
                        disabled={mutation.isPending}
                        onClick={() => {
                          mutation.reset()
                          setDecision({ item, action: 'approve' })
                        }}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={mutation.isPending}
                        onClick={() => {
                          mutation.reset()
                          setDecision({ item, action: 'reject' })
                        }}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                  {item.status === 'PUBLISHED' && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        mutation.reset()
                        setDecision({ item, action: 'disable' })
                      }}
                    >
                      Hide content
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal
        open={Boolean(decision)}
        title={
          decision?.action === 'approve'
            ? 'Confirm approval'
            : decision?.action === 'disable'
              ? 'Hide published content?'
              : 'Reject'
        }
        onClose={() => !mutation.isPending && setDecision(null)}
      >
        <form
          className="modal-form"
          onSubmit={(event) => {
            event.preventDefault()
            if (!decision) return
            const values = new FormData(event.currentTarget)
            mutation.mutate(
              {
                id: decision.item.id,
                action: decision.action,
                reason: String(values.get('reason') ?? ''),
              },
              {
                onSuccess: () => {
                  void query.refetch()
                  setDecision(null)
                },
              },
            )
          }}
        >
          <p>
            {decision &&
              ('artistName' in decision.item ? decision.item.artistName : decision.item.name)}
          </p>
          {decision?.action === 'reject' && (
            <Input label="Rejection reason" name="reason" required pattern=".*\S.*" />
          )}
          <WorkspaceError error={mutation.error} />
          <Button type="submit" loading={mutation.isPending}>
            Confirm
          </Button>
        </form>
      </Modal>
    </section>
  )
}
export function AdminWorkspace() {
  const location = useLocation()
  const kind: ReviewKind = location.pathname.endsWith('/songs')
    ? 'songs'
    : location.pathname.endsWith('/albums')
      ? 'albums'
      : 'artist-applications'
  return (
    <div className="page workspace-page">
      <h1>{kind === 'artist-applications' ? 'Artist applications' : kind === 'songs' ? 'Song review' : 'Album review'}</h1>
      <ReviewQueue kind={kind} />
    </div>
  )
}
