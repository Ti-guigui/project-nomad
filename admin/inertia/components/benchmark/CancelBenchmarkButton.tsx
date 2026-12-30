import { useState } from 'react'
import StyledButton from '~/components/StyledButton'
import StyledModal from '~/components/StyledModal'
import api from '~/lib/api'
import type { BenchmarkRunHook } from '~/hooks/useBenchmarkRun'

/**
 * "Cancel benchmark" for the live run view. Asks first, and for runs with an AI
 * stage offers to delete the AI benchmark model if this run downloaded it. The
 * run itself reports 'cancelled' over the progress channel, which ends the
 * running view, so this component only needs to send the request.
 */
export default function CancelBenchmarkButton({ run }: { run: BenchmarkRunHook }) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [deleteModel, setDeleteModel] = useState(false)
  const [requested, setRequested] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const includesAI = run.stages.some((stage) => stage.status === 'running_ai')

  const confirm = async () => {
    setError(null)
    setRequested(true)
    const res = await api.cancelBenchmark(includesAI && deleteModel)
    if (!res?.success) {
      setRequested(false)
      setError("Impossible d'annuler le banc d'essai. Veuillez réessayer.")
      return
    }
    setConfirmOpen(false)
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <StyledButton
        variant="outline"
        icon="IconPlayerStop"
        onClick={() => setConfirmOpen(true)}
        disabled={requested}
        loading={requested}
      >
        {requested ? 'Annulation…' : "Annuler le banc d'essai"}
      </StyledButton>
      <StyledModal
        open={confirmOpen}
        title="Annuler le banc d'essai ?"
        onClose={() => !requested && setConfirmOpen(false)}
        onCancel={() => setConfirmOpen(false)}
        cancelText="Continuer le test"
        onConfirm={confirm}
        confirmText="Annuler le banc d'essai"
        confirmVariant="danger"
        confirmLoading={requested}
      >
        <div className="space-y-4 text-left">
          <p className="text-sm text-text-muted">
            Le banc d'essai s'arrête en quelques secondes et les résultats de ce passage ne sont pas enregistrés.
          </p>
          {includesAI && (
            <label className="flex items-start gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={deleteModel}
                onChange={(e) => setDeleteModel(e.target.checked)}
                className="accent-desert-orange h-4 w-4 mt-0.5 rounded"
              />
              <span className="text-sm text-text-primary">
                Supprimer aussi le modèle d'IA du test si ce passage l'a téléchargé (environ 4,9 Go). Un modèle
                que vous aviez déjà n'est jamais supprimé. Si la case est décochée, un téléchargement partiel est
                conservé et reprendra au prochain test de l'IA.
              </span>
            </label>
          )}
          {error && <p className="text-sm text-desert-red">{error}</p>}
        </div>
      </StyledModal>
    </div>
  )
}
