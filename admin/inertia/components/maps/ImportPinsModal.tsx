import { useEffect, useState } from 'react'
import { IconUpload } from '@tabler/icons-react'

import StyledModal from '~/components/StyledModal'
import api from '~/lib/api'
import type { MarkerLayer } from '~/hooks/useMarkerLayers'
import type { ImportMarkerLayersResponse, MarkerLayerImportMode } from '../../../types/maps'

interface ImportPinsModalProps {
  open: boolean
  layers: MarkerLayer[]
  activeLayerId: number | null
  onClose: () => void
  onImported: (result: ImportMarkerLayersResponse) => void
}

const MODES: Array<{ value: MarkerLayerImportMode; label: string; hint: string }> = [
  {
    value: 'new',
    label: 'Ajouter comme nouveau calque',
    hint: 'Vos repères existants ne sont pas modifiés.',
  },
  {
    value: 'merge',
    label: 'Fusionner avec un calque existant',
    hint: 'Les repères déjà présents dans ce calque (même nom, même endroit) sont ignorés.',
  },
  {
    value: 'replace',
    label: 'Remplacer un calque existant',
    hint: "Supprime les repères de ce calque, puis importe le fichier.",
  },
]

const plural = (n: number, word: string) => `${n} ${word}${n < 2 ? '' : 's'}`

export function describeImport(result: ImportMarkerLayersResponse): string {
  const what = [plural(result.imported_pins, 'repère')]
  if (result.imported_routes > 0) what.push(plural(result.imported_routes, 'route'))
  const into = result.layers.map((l) => `« ${l.name} »`).join(', ')
  let text = `Importé dans ${into} : ${what.join(' et ')}.`
  if (result.skipped_duplicates > 0) {
    text += ` Doublons ignorés : ${result.skipped_duplicates}.`
  }
  return text
}

// Import a NOMAD pin file (#1387).
export default function ImportPinsModal({
  open,
  layers,
  activeLayerId,
  onClose,
  onImported,
}: ImportPinsModalProps) {
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<MarkerLayerImportMode>('new')
  const [targetLayerId, setTargetLayerId] = useState<number | null>(activeLayerId)
  const [confirmingReplace, setConfirmingReplace] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<string | null>(null)

  // Start fresh each time the dialog opens.
  useEffect(() => {
    if (!open) return
    setFile(null)
    setMode('new')
    setTargetLayerId(activeLayerId)
    setConfirmingReplace(false)
    setBusy(false)
    setError(null)
    setSummary(null)
  }, [open, activeLayerId])

  const target = layers.find((l) => l.id === targetLayerId) ?? null
  const needsTarget = mode !== 'new'

  const runImport = async () => {
    if (!file) return
    if (mode === 'replace' && !confirmingReplace) {
      setConfirmingReplace(true)
      return
    }
    setBusy(true)
    setError(null)
    const response = await api.importMarkerLayers({
      file,
      mode,
      targetLayerId: needsTarget ? (target?.id ?? undefined) : undefined,
    })
    setBusy(false)
    setConfirmingReplace(false)
    if (!response.ok) {
      setError(response.message)
      return
    }
    setSummary(describeImport(response.result))
    onImported(response.result)
  }

  if (summary) {
    return (
      <StyledModal
        open={open}
        title="Import terminé"
        icon={<IconUpload className="size-8 text-desert-green" />}
        confirmText="Terminé"
        onConfirm={onClose}
        onClose={onClose}
      >
        <p className="text-sm text-text-primary">{summary}</p>
      </StyledModal>
    )
  }

  return (
    <StyledModal
      open={open}
      title="Importer des repères"
      icon={<IconUpload className="size-8 text-desert-green" />}
      cancelText="Annuler"
      onCancel={onClose}
      onClose={onClose}
      confirmText={
        confirmingReplace && target ? `Supprimer ${plural(target.markerCount, 'repère')} et importer` : 'Importer'
      }
      confirmVariant={confirmingReplace ? 'danger' : 'primary'}
      confirmLoading={busy}
      confirmDisabled={!file || (needsTarget && !target)}
      onConfirm={runImport}
    >
      <div className="space-y-4 text-left">
        <div>
          <label className="mb-1 block text-sm font-medium text-text-primary" htmlFor="pin-file">
            Fichier de repères
          </label>
          <input
            id="pin-file"
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null)
              setError(null)
              setConfirmingReplace(false)
            }}
            className="block w-full text-sm text-text-secondary file:mr-3 file:rounded file:border-0 file:bg-desert-green file:px-3 file:py-1.5 file:text-sm file:text-white"
          />
          <p className="mt-1 text-xs text-text-muted">
            Un fichier .json exporté depuis le panneau Repères d'un serveur Project NOMAD.
          </p>
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-text-primary">Que faire de ce fichier ?</legend>
          {MODES.map((option) => (
            <label key={option.value} className="flex cursor-pointer items-start gap-2">
              <input
                type="radio"
                name="import-mode"
                value={option.value}
                checked={mode === option.value}
                onChange={() => {
                  setMode(option.value)
                  setConfirmingReplace(false)
                }}
                className="mt-1 accent-desert-green"
              />
              <span>
                <span className="block text-sm text-text-primary">{option.label}</span>
                <span className="block text-xs text-text-muted">{option.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {needsTarget && (
          <div>
            <label className="mb-1 block text-sm font-medium text-text-primary" htmlFor="pin-target">
              Calque
            </label>
            <select
              id="pin-target"
              value={targetLayerId ?? ''}
              onChange={(e) => {
                setTargetLayerId(Number(e.target.value))
                setConfirmingReplace(false)
              }}
              className="block w-full rounded border border-border-default bg-surface-primary px-2 py-1.5 text-sm text-text-primary focus:border-desert-green focus:outline-none"
            >
              {layers.map((layer) => (
                <option key={layer.id} value={layer.id}>
                  {layer.name} ({plural(layer.markerCount, 'repère')})
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-text-muted">
              Si le fichier contient plusieurs calques, tous ses repères iront dans celui-ci.
            </p>
          </div>
        )}

        {confirmingReplace && target && (
          <p className="rounded border border-desert-red/40 bg-desert-red/10 px-3 py-2 text-sm text-text-primary">
            Cela supprime {plural(target.markerCount, 'repère')} dans « {target.name} » avant l'import.
            Cette action est irréversible.
          </p>
        )}

        {error && (
          <p className="rounded border border-desert-red/40 bg-desert-red/10 px-3 py-2 text-sm text-text-primary">
            {error}
          </p>
        )}
      </div>
    </StyledModal>
  )
}
