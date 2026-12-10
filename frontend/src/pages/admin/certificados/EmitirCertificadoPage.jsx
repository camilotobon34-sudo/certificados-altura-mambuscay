import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ArrowLeft, ArrowRight, CircleCheck, Eye, FilePen, FilePlus2, Search, TriangleAlert, UserPlus } from 'lucide-react'
import { DatosPlantillaFields } from '../../../components/certificados/DatosPlantillaFields.jsx'
import { InfoFijaCurso } from '../../../components/certificados/InfoFijaCurso.jsx'
import { plantillaDeCurso } from '../../../lib/plantillas.js'
import { GuardarCertificadoButton } from '../../../components/certificados/GuardarCertificadoButton.jsx'
import { QRBlock } from '../../../components/certificados/QRBlock.jsx'
import { Alert } from '../../../components/ui/Alert.jsx'
import { Button } from '../../../components/ui/Button.jsx'
import { Card } from '../../../components/ui/Card.jsx'
import { EmptyState, ErrorState, Spinner } from '../../../components/ui/Feedback.jsx'
import { Input } from '../../../components/ui/Field.jsx'
import { Modal } from '../../../components/ui/Modal.jsx'
import { PageHeader } from '../../../components/ui/PageHeader.jsx'
import { Stepper } from '../../../components/ui/Stepper.jsx'
import { useApi } from '../../../hooks/useApi.js'
import { api } from '../../../lib/api.js'
import { constanciaDesdeInterno } from '../../../lib/constancia.js'
import {
  ARL_POR_DEFECTO,
  DATOS_PLANTILLA_VACIOS,
  datosPlantillaParaApi,
  empresaPorDefecto,
  fechasFormacionSugeridas,
  entrenadorPorDefecto,
  validarDatosPlantilla,
} from '../../../lib/datos-plantilla.js'
import {
  addMonthsIso,
  esCursoCoordinador,
  esFechaIndefinida,
  esReentrenamiento,
  FECHA_VENCIMIENTO_INDEFINIDA,
  formatDate,
  formatLongDate,
  fullName,
  tituloFormacion,
  todayIso,
} from '../../../lib/format.js'
import { verificationUrl } from '../../../lib/verification.js'

const STEPS = ['Persona', 'Curso y nivel', 'Fechas e intensidad', 'Empresa del trabajador', 'Revisión']
const REVISION = STEPS.length - 1
const FECHAS_INICIALES = () => ({ fechaExpedicion: todayIso(), fechaVencimiento: '', intensidadHoraria: '', numeroCertificado: '' })
const REENTRENAMIENTO_MIN = 8

const minimoHoras = (curso) =>
  curso?.tipoActividadCodigo === 'REENTRENAMIENTO' ? REENTRENAMIENTO_MIN : (curso?.nivelIntensidadMinima ?? 1)

function CertificadosVigentes({ vigentes }) {
  if (!vigentes.length) return null
  return (
    <Alert
      tone="warning"
      title={
        vigentes.length === 1
          ? 'Esta persona ya tiene un certificado vigente'
          : `Esta persona ya tiene ${vigentes.length} certificados vigentes`
      }
    >
      <ul className="mt-1 flex flex-col gap-1 text-sm text-ink">
        {vigentes.map((c) => (
          <li key={c.id}>
            <Link to={`/admin/certificados/${c.id}`} target="_blank" className="font-semibold underline-offset-2 hover:underline">
              {c.curso}
            </Link>{' '}
            · <span className="font-mono">{c.numeroCertificado}</span> · expedido el {formatDate(c.fechaExpedicion)}
            {esFechaIndefinida(c.fechaVencimiento)
              ? ', vigencia indefinida'
              : `, vence el ${formatDate(c.fechaVencimiento)}`}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm">Verifique que no se trate de la misma capacitación antes de emitir otro.</p>
    </Alert>
  )
}

function AlertaDuplicado({ persona, certificado, onCancelar, onContinuar, onCerrar }) {
  return (
    <Modal
      open
      title="Esta persona ya tiene este certificado"
      onClose={onCerrar}
      footer={
        <>
          <Button variant="ghost" onClick={onCancelar}>
            Cancelar certificado
          </Button>
          <Button icon={FilePlus2} onClick={onContinuar}>
            Sacar de todos modos
          </Button>
        </>
      }
    >
      <div className="flex gap-3">
        <TriangleAlert className="mt-0.5 size-6 shrink-0 text-warning" aria-hidden="true" />
        <div className="flex flex-col gap-2 text-ink">
          <p>
            <strong>{fullName(persona)}</strong> sacó un certificado de <strong>{certificado.curso}</strong> el{' '}
            <strong>{formatLongDate(certificado.fechaExpedicion)}</strong>.
          </p>
          <p className="text-sm text-muted">
            Número{' '}
            <Link to={`/admin/certificados/${certificado.id}`} target="_blank" className="font-mono font-semibold text-ink hover:underline">
              {certificado.numeroCertificado}
            </Link>{' '}
            ·{' '}
            {esFechaIndefinida(certificado.fechaVencimiento)
              ? 'con vigencia indefinida'
              : `vigente hasta el ${formatLongDate(certificado.fechaVencimiento)}`}
            .
          </p>
          <p className="text-sm">¿Desea sacar un nuevo certificado de todos modos?</p>
        </div>
      </div>
    </Modal>
  )
}

function StepPersona({ persona, onSelect, onEdit, onRegister, vigentes }) {
  const [q, setQ] = useState('')
  const [term, setTerm] = useState('')
  const { data, loading, error } = useApi(
    (signal) => (term ? api.get('/personas', { q: term, size: 8 }, { signal }) : Promise.resolve(null)),
    [term],
  )

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault()
          setTerm(q.trim())
        }}
      >
        <div className="flex-1">
          <Input label="Buscar persona por documento o nombre" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ej. 1087654321" />
        </div>
        <Button type="submit" icon={Search}>
          Buscar
        </Button>
        <Button onClick={onRegister} variant="secondary" icon={UserPlus}>
          Registrar nueva
        </Button>
      </form>

      {persona && (
        <Alert tone="success" title="Persona seleccionada">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{fullName(persona)} · {persona.tipoDocumento} {persona.numeroDocumento}</span>
            <Button size="sm" variant="ghost" icon={FilePen} onClick={onEdit}>
              Corregir datos
            </Button>
          </div>
        </Alert>
      )}
      <CertificadosVigentes vigentes={vigentes} />

      {loading && term && <Spinner />}
      {error && <ErrorState error={error} />}
      {data && data.items.length === 0 && (
        <EmptyState title="No se encontraron personas" description="Verifique el documento o registre una nueva persona." />
      )}
      {data?.items.length > 0 && (
        <ul className="divide-y divide-line rounded-[var(--radius-control)] border border-line">
          {data.items.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onSelect(p)}
                disabled={!p.activo}
                className={`flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50 ${persona?.id === p.id ? 'bg-primary/5' : ''}`}
              >
                <span>
                  <span className="block font-semibold">{fullName(p)}</span>
                  <span className="font-mono text-sm text-muted">
                    {p.tipoDocumento} {p.numeroDocumento}
                  </span>
                </span>
                {persona?.id === p.id ? (
                  <CircleCheck className="size-5 text-success" aria-label="Seleccionada" />
                ) : (
                  !p.activo && <span className="text-xs text-muted">Inactiva</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function StepCurso({ curso, onSelect, vigentes }) {
  const cursoId = curso?.id
  const { data, loading, error } = useApi((signal) => api.get('/cursos', { activos: 1 }, { signal }))
  if (loading) return <Spinner />
  if (error) return <ErrorState error={error} />
  const plantilla = curso ? plantillaDeCurso(curso) : null
  return (
    <div className="flex flex-col gap-6">
      <fieldset className="grid gap-3 md:grid-cols-2">
        <legend className="sr-only">Seleccione el curso</legend>
        {data.items.map((c) => {
          const vigente = vigentes.find((v) => Number(v.cursoId) === Number(c.id))
          return (
            <label
              key={c.id}
              className={`flex cursor-pointer gap-3 rounded-[var(--radius-card)] border p-4 transition-colors ${
                cursoId === c.id ? 'border-primary bg-primary/5 ring-2 ring-primary/20' : 'border-line hover:border-primary/50'
              }`}
            >
              <input type="radio" name="curso" className="mt-1 accent-primary" checked={cursoId === c.id} onChange={() => onSelect(c)} />
              <span>
                <span className="block font-semibold text-ink">{c.nombre}</span>
                {tituloFormacion(c) && tituloFormacion(c) !== c.nombre && (
                  <span className="block text-sm text-muted">{tituloFormacion(c)}</span>
                )}
                <span className="mt-2 inline-flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-accent-soft px-2 py-0.5 font-medium text-warning">{c.intensidadHoraria} horas</span>
                  {c.prefijoCodigo && (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono font-medium text-primary">{c.prefijoCodigo}</span>
                  )}
                  {vigente && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 font-semibold text-warning">
                      <TriangleAlert className="size-3" aria-hidden="true" />
                      Ya tiene uno vigente hasta {formatDate(vigente.fechaVencimiento)}
                    </span>
                  )}
                </span>
              </span>
            </label>
          )
        })}
      </fieldset>
      {plantilla && (
        <div className="rounded-[var(--radius-card)] border border-line p-4">
          <InfoFijaCurso plantilla={plantilla} compacto />
        </div>
      )}
    </div>
  )
}

function StepFechas({ values, curso, onChange, errors }) {
  const setVenc = (months) => onChange({ ...values, fechaVencimiento: addMonthsIso(values.fechaExpedicion || todayIso(), months) })
  const coordinador = esCursoCoordinador(curso)
  const indefinido = esFechaIndefinida(values.fechaVencimiento)
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Input
        label="Fecha de expedición"
        type="date"
        required
        value={values.fechaExpedicion}
        onChange={(e) => onChange({ ...values, fechaExpedicion: e.target.value })}
        error={errors.fechaExpedicion}
      />
      <div className="flex flex-col gap-2">
        {coordinador || indefinido ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-ink">
              Fecha de vencimiento <span className="text-danger">*</span>
            </span>
            <div className="flex min-h-11 items-center justify-between rounded-[var(--radius-control)] border border-line bg-surface-elevated px-3">
              <span className="font-semibold text-ink">Indefinido</span>
              {!coordinador && (
                <button
                  type="button"
                  className="text-sm font-medium text-primary hover:underline"
                  onClick={() => onChange({ ...values, fechaVencimiento: '' })}
                >
                  Cambiar
                </button>
              )}
            </div>
            <p className="text-xs text-muted">
              {coordinador
                ? 'En Coordinador la vigencia es indefinida, según la política del centro.'
                : 'Definida por la política del centro de formación.'}
            </p>
            {errors.fechaVencimiento && <p className="text-sm text-danger">{errors.fechaVencimiento}</p>}
          </div>
        ) : (
          <Input
            label="Fecha de vencimiento"
            type="date"
            required
            min={values.fechaExpedicion}
            value={values.fechaVencimiento}
            onChange={(e) => onChange({ ...values, fechaVencimiento: e.target.value })}
            error={errors.fechaVencimiento}
            hint="Definida por la política del centro de formación."
          />
        )}
        {!coordinador && (
          <div className="flex flex-wrap gap-1">
            {[12, 18, 24].map((m) => (
              <button key={m} type="button" onClick={() => setVenc(m)} className="min-h-9 rounded-full border border-line px-3 text-xs font-medium text-primary hover:bg-primary/5">
                +{m} meses
              </button>
            ))}
          </div>
        )}
      </div>
      <Input
        label="Intensidad horaria"
        type="number"
        required
        min={minimoHoras(curso)}
        value={values.intensidadHoraria}
        onChange={(e) => onChange({ ...values, intensidadHoraria: e.target.value })}
        error={errors.intensidadHoraria}
        hint={`Mínimo ${minimoHoras(curso)} horas (Res. 4272 de 2021).`}
      />
      <div className="md:col-span-3">
        <Input
          label="Número de certificado (opcional)"
          value={values.numeroCertificado}
          onChange={(e) => onChange({ ...values, numeroCertificado: e.target.value })}
          error={errors.numeroCertificado}
          placeholder="Déjelo vacío para asignarlo automáticamente"
          hint={
            curso?.proximoCodigo
              ? `Si lo deja vacío se asigna el siguiente código del curso (${curso.proximoCodigo}).`
              : 'Si lo deja vacío se asigna automáticamente.'
          }
          className="font-mono uppercase"
        />
      </div>
    </div>
  )
}

const rangoFormacion = ({ fechaInicioFormacion: i, fechaFinFormacion: f }) =>
  i && f && i !== f ? `${formatDate(i)} al ${formatDate(f)}` : i || f ? formatDate(i || f) : '—'

function Resumen({ persona, curso, fechas, plantilla }) {
  const rows = [
    ['Persona certificada', fullName(persona)],
    ['Documento', `${persona.tipoDocumento} ${persona.numeroDocumento}`],
    ['Curso', curso.nombre],
    [esReentrenamiento(curso) ? 'Tipo de formación' : 'Nivel de formación', tituloFormacion(curso) || '—'],
    ['Intensidad horaria', `${fechas.intensidadHoraria} horas`],
    ['Fecha de expedición', formatDate(fechas.fechaExpedicion)],
    ['Fecha de vencimiento', formatDate(fechas.fechaVencimiento)],
    [
      'Número de certificado',
      fechas.numeroCertificado.trim().toUpperCase() ||
        (curso.proximoCodigo ? `${curso.proximoCodigo} (automático)` : 'Automático'),
    ],
    ['Código de verificación', 'Automático y único (p. ej. 7K4P-X9QM-2RTD)'],
    [
      'Empresa donde trabaja',
      [plantilla.empresa, plantilla.nitEmpresa && `NIT ${plantilla.nitEmpresa}`].filter(Boolean).join(' · ') ||
        'Independiente (no sale en el certificado)',
    ],
    [
      'Representante legal',
      [plantilla.representanteLegal, plantilla.documentoRepresentante && `CC ${plantilla.documentoRepresentante}`]
        .filter(Boolean)
        .join(' · ') || '—',
    ],
    ['ARL', plantilla.arl],
    ['Formación realizada', rangoFormacion(plantilla)],
    ['Entrenador', plantilla.entrenador || '—'],
  ]
  return (
    <dl className="divide-y divide-line rounded-[var(--radius-control)] border border-line">
      {rows.map(([label, value]) => (
        <div key={label} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:justify-between">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

// I-09: Emitir certificado (HU-09).
export default function EmitirCertificadoPage() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const preselectedId = searchParams.get('personaId')
  const draft = location.state?.certificadoDraft
  const restoredDraft = draft && String(draft.personaId ?? '') === String(preselectedId ?? '') ? draft : null
  const [step, setStep] = useState(() => Math.min(Math.max(Number(restoredDraft?.step) || 0, 0), REVISION))
  const [persona, setPersona] = useState(restoredDraft?.persona ?? null)
  const [curso, setCurso] = useState(restoredDraft?.curso ?? null)
  const [fechas, setFechas] = useState(restoredDraft?.fechas ?? FECHAS_INICIALES)
  const [plantilla, setPlantilla] = useState(restoredDraft?.plantilla ?? DATOS_PLANTILLA_VACIOS)
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [emitido, setEmitido] = useState(null)
  const [confirmaDuplicado, setConfirmaDuplicado] = useState(Boolean(restoredDraft?.confirmaDuplicado))
  const [alertaDuplicado, setAlertaDuplicado] = useState(false)
  const draftState = {
    certificadoDraft: {
      personaId: persona ? String(persona.id) : null,
      step,
      persona,
      curso,
      fechas,
      plantilla,
      confirmaDuplicado,
    },
  }
  const registrarPersona = () => navigate('/admin/personas/nueva?retorno=emitir', { state: draftState })
  const editarPersona = () => {
    if (!persona) return
    navigate(`/admin/personas/${persona.id}/editar?retorno=emitir`, { state: draftState })
  }
  const reset = () => {
    setAlertaDuplicado(false)
    setStep(0)
    setPersona(null)
    setCurso(null)
    setFechas(FECHAS_INICIALES())
    setPlantilla(DATOS_PLANTILLA_VACIOS)
    setErrors({})
    setSubmitError('')
    setEmitido(null)
    setConfirmaDuplicado(false)
  }

  useApi(async (signal) => {
    if (!preselectedId) return null
    const { persona: p } = await api.get(`/personas/${preselectedId}`, undefined, { signal })
    setPersona(p)
    return p
  }, [preselectedId])

  const historial = useApi(
    (signal) => (persona ? api.get(`/personas/${persona.id}`, undefined, { signal }) : Promise.resolve(null)),
    [persona?.id],
  )
  const vigentes = (historial.data?.certificados ?? []).filter((c) => c.estado === 'VIGENTE')
  const vigenteDe = (c) => (c ? vigentes.find((v) => Number(v.cursoId) === Number(c.id)) : null)
  const duplicado = vigenteDe(curso)

  const selectPersona = (p) => {
    setPersona(p)
    setConfirmaDuplicado(false)
  }

  const selectCurso = (c) => {
    setCurso(c)
    setConfirmaDuplicado(false)
    setAlertaDuplicado(Boolean(vigenteDe(c)))
    setFechas((f) => ({
      ...f,
      intensidadHoraria: String(c.intensidadHoraria),
      // Coordinador: vigencia indefinida (política del centro). Otros cursos: quitar indefinido si venía de Coordinador.
      fechaVencimiento: esCursoCoordinador(c)
        ? FECHA_VENCIMIENTO_INDEFINIDA
        : esFechaIndefinida(f.fechaVencimiento)
          ? ''
          : f.fechaVencimiento,
    }))
    const entrenador = entrenadorPorDefecto(c)
    setPlantilla((v) => ({ ...v, entrenador, ...empresaPorDefecto(c, entrenador) }))
  }

  const sacarDeTodosModos = () => {
    setConfirmaDuplicado(true)
    setAlertaDuplicado(false)
  }

  // Cerrar la alerta sin decidir deja el curso sin seleccionar.
  const cerrarAlerta = () => {
    setAlertaDuplicado(false)
    setCurso(null)
  }

  const validateFechas = () => {
    const next = {}
    if (!fechas.fechaExpedicion) next.fechaExpedicion = 'Seleccione la fecha de expedición'
    if (!fechas.fechaVencimiento) next.fechaVencimiento = 'Seleccione la fecha de vencimiento'
    else if (fechas.fechaVencimiento < fechas.fechaExpedicion) next.fechaVencimiento = 'Debe ser posterior a la expedición'
    if (Number(fechas.intensidadHoraria) < minimoHoras(curso)) next.intensidadHoraria = `Mínimo ${minimoHoras(curso)} horas`
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const validatePlantilla = () => {
    const next = validarDatosPlantilla(plantilla)
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const canContinue = [Boolean(persona), Boolean(curso), true, true, true][step]

  const next = () => {
    if (step === 1 && duplicado && !confirmaDuplicado) {
      setAlertaDuplicado(true)
      return
    }
    if (step === 2 && !validateFechas()) return
    if (step === 3 && !validatePlantilla()) return
    if (step === 2) {
      setPlantilla((v) => ({
        ...v,
        arl: v.arl || ARL_POR_DEFECTO,
        ...(v.fechaInicioFormacion || v.fechaFinFormacion
          ? {}
          : fechasFormacionSugeridas(fechas.fechaExpedicion, fechas.intensidadHoraria)),
      }))
    }
    setStep((s) => Math.min(s + 1, REVISION))
  }

  const emitir = async () => {
    setSubmitting(true)
    setSubmitError('')
    try {
      const result = await api.post('/certificados', {
        personaId: persona.id,
        cursoId: curso.id,
        fechaExpedicion: fechas.fechaExpedicion,
        fechaVencimiento: fechas.fechaVencimiento,
        intensidadHoraria: Number(fechas.intensidadHoraria),
        numeroCertificado: fechas.numeroCertificado.trim() || undefined,
        confirmarDuplicado: confirmaDuplicado,
        ...datosPlantillaParaApi(plantilla),
      })
      setEmitido(result.certificado)
    } catch (err) {
      setSubmitError(Object.values(err.fieldErrors ?? {})[0] ?? err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (emitido) {
    return (
      <>
        <PageHeader title="Certificado emitido" backTo="/admin/certificados" backLabel="Certificados" />
        <Card>
          <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
            <div>
              <Alert tone="success" title="El certificado se emitió correctamente" className="mb-4" />
              <p className="text-sm text-muted">Código de verificación (entregar al titular)</p>
              <p className="mb-3 inline-block rounded-[var(--radius-control)] bg-accent-soft px-3 py-1 font-mono text-2xl font-semibold text-ink">
                {emitido.codigoVerificacion}
              </p>
              <p className="text-sm text-muted">Número de certificado</p>
              <p className="mb-3 font-mono text-xl font-medium">{emitido.numeroCertificado}</p>
              <p className="text-sm text-muted">Persona</p>
              <p className="mb-3 font-semibold">{fullName(emitido)}</p>
              <p className="text-sm text-muted">URL pública de verificación</p>
              <p className="mb-6 break-all font-mono text-sm">{verificationUrl(emitido.codigoVerificacion)}</p>
              <div className="flex flex-wrap gap-2">
                <Button to={`/admin/certificados/${emitido.id}`} icon={Eye}>
                  Ver detalle
                </Button>
                <Button variant="secondary" icon={FilePlus2} onClick={reset}>
                  Emitir otro
                </Button>
              </div>
              <GuardarCertificadoButton constancia={constanciaDesdeInterno(emitido)} automatico className="mt-4 max-w-sm" />
            </div>
            <QRBlock codigo={emitido.codigoVerificacion} numero={emitido.numeroCertificado} />
          </div>
        </Card>
      </>
    )
  }

  return (
    <>
      <PageHeader title="Emitir certificado" backTo="/admin/certificados" backLabel="Certificados" />
      <Stepper
        steps={STEPS}
        current={step}
        onChange={(nextStep) => {
          setErrors({})
          setSubmitError('')
          setStep(nextStep)
        }}
      />
      {alertaDuplicado && duplicado && (
        <AlertaDuplicado
          persona={persona}
          certificado={duplicado}
          onCancelar={reset}
          onContinuar={sacarDeTodosModos}
          onCerrar={cerrarAlerta}
        />
      )}
      <Card title={STEPS[step]}>
        {step === 0 && <StepPersona persona={persona} onSelect={selectPersona} onEdit={editarPersona} onRegister={registrarPersona} vigentes={vigentes} />}
        {step === 1 && <StepCurso curso={curso} onSelect={selectCurso} vigentes={vigentes} />}
        {step === 2 && <StepFechas values={fechas} curso={curso} onChange={setFechas} errors={errors} />}
        {step === 3 && (
          <DatosPlantillaFields
            values={plantilla}
            curso={curso}
            onChange={setPlantilla}
            errors={errors}
            onClearError={(campo) => setErrors((e) => ({ ...e, [campo]: undefined }))}
          />
        )}
        {step === REVISION && (
          <div className="flex flex-col gap-4">
            {duplicado && (
              <Alert tone="warning" title="Se sacará de todos modos">
                {fullName(persona)} ya tiene el certificado{' '}
                <Link to={`/admin/certificados/${duplicado.id}`} target="_blank" className="font-mono font-semibold hover:underline">
                  {duplicado.numeroCertificado}
                </Link>{' '}
                de este curso, sacado el {formatLongDate(duplicado.fechaExpedicion)}.
              </Alert>
            )}
            <Resumen persona={persona} curso={curso} fechas={fechas} plantilla={plantilla} />
            <p className="text-sm text-muted">Si necesita corregir algo, seleccione cualquiera de los pasos anteriores.</p>
            <p className="text-sm text-muted">
              Al emitir, el sistema generará el código único de consulta y el código QR. El titular consultará su certificado
              con su tipo y número de documento más este código.
            </p>
            {submitError && <Alert tone="error" title={submitError} />}
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-between gap-2 border-t border-line pt-4">
          {step > 0 ? (
            <Button variant="ghost" icon={ArrowLeft} onClick={() => setStep(step - 1)}>
              Anterior
            </Button>
          ) : (
            <Link to="/admin/certificados" className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink">
              Cancelar
            </Link>
          )}
          {step < REVISION ? (
            <Button iconRight={ArrowRight} onClick={next} disabled={!canContinue}>
              Continuar
            </Button>
          ) : (
            <Button icon={FilePlus2} onClick={emitir} loading={submitting} disabled={Boolean(duplicado) && !confirmaDuplicado}>
              Emitir certificado
            </Button>
          )}
        </div>
      </Card>
    </>
  )
}
