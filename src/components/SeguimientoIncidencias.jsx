import { useState, useMemo, useEffect, useCallback } from 'react'
import { MOCK_INCIDENCIAS_POR_USUARIO } from '../services/mockData'

const ITEMS_POR_PAGINA = 10
import './SeguimientoIncidencias.css'
import HelpModal from './HelpModal'
import HistorialIncidencia, { formatearFechaHora } from './HistorialIncidencia'
import SpeechRecognition, { useSpeechRecognition } from 'react-speech-recognition'
import TextoExpandible from './comun/TextoExpandible'
import TrazabilidadEstado from './comun/TrazabilidadEstado'
import { ESTADO_LABEL } from '../utils/incidenciaConstants'

// Iconos SVG inline
const IconTotal = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M19 3H5C3.9 3 3 3.9 3 5V19C3 20.1 3.9 21 5 21H19C20.1 21 21 20.1 21 19V5C21 3.9 20.1 3 19 3ZM19 19H5V5H19V19Z" fill="currentColor" />
    <path d="M7 12H9V17H7V12ZM11 7H13V17H11V7ZM15 10H17V17H15V10Z" fill="currentColor" />
  </svg>
)

const IconProceso = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12 20C7.59 20 4 16.41 4 12C4 7.59 7.59 4 12 4C16.41 4 20 7.59 20 12C20 16.41 16.41 20 12 20Z" fill="currentColor" />
    <path d="M12 6C8.69 6 6 8.69 6 12C6 15.31 8.69 18 12 18C15.31 18 18 15.31 18 12C18 8.69 15.31 6 12 6ZM12 16C9.79 16 8 14.21 8 12C8 9.79 9.79 8 12 8C14.21 8 16 9.79 16 12C16 14.21 14.21 16 12 16Z" fill="currentColor" />
    <path d="M12 10C10.9 10 10 10.9 10 12C10 13.1 10.9 14 12 14C13.1 14 14 13.1 14 12C14 10.9 13.1 10 12 10Z" fill="currentColor" />
  </svg>
)

const IconPendientes = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M1 21H23L12 2L1 21ZM13 18H11V16H13V18ZM13 14H11V10H13V14Z" fill="currentColor" />
  </svg>
)

const IconResueltos = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12 20C7.59 20 4 16.41 4 12C4 7.59 7.59 4 12 4C16.41 4 20 7.59 20 12C20 16.41 16.41 20 12 20Z" fill="currentColor" />
    <path d="M9.29 16.29L5.7 12.7C5.31 12.31 5.31 11.68 5.7 11.29C6.09 10.9 6.72 10.9 7.11 11.29L10 14.17L16.88 7.29C17.27 6.9 17.9 6.9 18.29 7.29C18.68 7.68 18.68 8.31 18.29 8.7L10.7 16.29C10.31 16.68 9.68 16.68 9.29 16.29Z" fill="currentColor" />
  </svg>
)


const ESTADOS = {
  PENDIENTE: 'pending',
  EN_PROCESO: 'in-progress',
  RESUELTO: 'resolved'
}

const CLASES_ESTADO = {
  pending: 'estado--pending',
  'in-progress': 'estado--progress',
  resolved: 'estado--resolved'
}

const FILTROS_ESTADO = [
  { valor: 'todos', texto: 'Todos' },
  { valor: 'pending', texto: 'Pendientes' },
  { valor: 'in-progress', texto: 'En Proceso' },
  { valor: 'resolved', texto: 'Resueltas' },
]

export default function SeguimientoIncidencias({ incidencias: propsIncidencias }) {
  const [filtroEstado, setFiltroEstado] = useState('todos')
  const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8080' : 'https://backend-trabajofinal.onrender.com')
  const [busqueda, setBusqueda] = useState('')
  const INCIDENCIAS_FALSAS = []
  const [tamañoLetra, setTamañoLetra] = useState(1);
  const [metricas, setMetricas] = useState({ total: 0, enProceso: 0, pendientes: 0, resueltos: 0 })
  const [cargandoMetricas, setCargandoMetricas] = useState(false)
  const [incidencias, setIncidencias] = useState(INCIDENCIAS_FALSAS)
  const [showHelpModal, setShowHelpModal] = useState(false)
  const [incidenciaDetalle, setIncidenciaDetalle] = useState(null)
  const [paginaActual, setPaginaActual] = useState(1)
  const { transcript, listening, resetTranscript, browserSupportsSpeechRecognition } = useSpeechRecognition()

  // Reset page to 1 when filters change
  useEffect(() => {
    setPaginaActual(1)
  }, [filtroEstado, busqueda])

  function cargarDatosDemo() {
    const incidenciasMock = (MOCK_INCIDENCIAS_POR_USUARIO[1] || []).map(inc => ({
      ...inc,
      idIncidencia: inc.id,
      titulo: inc.categoria,
    }))
    const incidenciasLocales = JSON.parse(localStorage.getItem('incidenciasLocales') || '[]').map(inc => ({
      ...inc,
      idIncidencia: inc.id || `local-${Date.now()}`,
      titulo: inc.categoria || inc.titulo,
    }))
    const todasIncidencias = [...incidenciasMock, ...incidenciasLocales]
    setIncidencias(todasIncidencias)

    const total = todasIncidencias.length
    const enProceso = todasIncidencias.filter(i => i.estado === 'EN_PROCESO').length
    const pendientes = todasIncidencias.filter(i => i.estado === 'PENDIENTE' || i.estado === 'Pendiente').length
    const resueltos = todasIncidencias.filter(i => i.estado === 'RESUELTO').length
    setMetricas({ total, enProceso, pendientes, resueltos })
  }

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token === 'demo-token' || token === 'demo-token-admin') {
      cargarDatosDemo()
    }
    function handleNuevaIncidencia() {
      const token = localStorage.getItem('token')
      if (token === 'demo-token' || token === 'demo-token-admin') {
        cargarDatosDemo()
      }
    }
    window.addEventListener('incidencia-registrada', handleNuevaIncidencia)
    return () => window.removeEventListener('incidencia-registrada', handleNuevaIncidencia)
  }, [])

  useEffect(() => {
    async function obtenerMetricas() {
      try {
        const token = localStorage.getItem('token')
        if (token === 'demo-token' || token === 'demo-token-admin') {
          return
        }
        const response = await fetch(`${API_BASE}/incidencias/metricas`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        })
        const data = await response.json()
        setMetricas(data)
      } catch (error) {
        console.error('Error al obtener metricas:', error)
        setMetricas({ total: 0, enProceso: 0, pendientes: 0, resueltos: 0 })
      } finally {
        setCargandoMetricas(false)
      }
    }
    obtenerMetricas()
  }, [])
  useEffect(() => {
    async function mostrarIncidencias() {
      try {
        const token = localStorage.getItem('token')
        if (token === 'demo-token' || token === 'demo-token-admin') {
          return
        }
        const response = await fetch(`${API_BASE}/incidencias/seguir`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        })
        const data2 = await response.json()
        setIncidencias(data2)
      } catch (error) {
        console.error('Error al obtener incidencias', error)
        setIncidencias(INCIDENCIAS_FALSAS)
      }
    }
    mostrarIncidencias()
  }, [])
  const sinIncidencias = metricas.total === 0
  const formatearFecha = (fechaString) => {
    if (!fechaString) return '';
    const fecha = new Date(fechaString);
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(fecha).replace(/\//g, '-');
  };
  const porcentajeEnProceso = metricas.total > 0 ? (metricas.enProceso / metricas.total) * 100 : 0
  const porcentajePendientes = metricas.total > 0 ? (metricas.pendientes / metricas.total) * 100 : 0
  const porcentajeResueltos = metricas.total > 0 ? (metricas.resueltos / metricas.total) * 100 : 0
  const incidenciasFiltradas = incidencias.filter(incidencia => {
    const coincideEstado = filtroEstado === 'todos' ||
      ESTADOS[incidencia.estado] === filtroEstado
    const fechaFormateada = formatearFecha(incidencia.fecha).toLowerCase();
    const coincideBusqueda =
      fechaFormateada.includes(busqueda.toLowerCase()) ||
      incidencia.titulo.toLowerCase().includes(busqueda.toLowerCase()) ||
      (incidencia.direccionTexto?.toLowerCase() ?? '').includes(busqueda.toLowerCase())
    return coincideEstado && coincideBusqueda
  })

  const totalPaginas = Math.ceil(incidenciasFiltradas.length / ITEMS_POR_PAGINA)
  const incidenciasPaginadas = incidenciasFiltradas.slice(
    (paginaActual - 1) * ITEMS_POR_PAGINA,
    paginaActual * ITEMS_POR_PAGINA
  )

  return (
    <main className="seguimiento" style={{ '--font-scale': tamañoLetra }}>
      <div className="recomendaciones_header">
        <h2 className="seguimiento__title">Seguimiento de Incidencias</h2>
        <button
          type="button"
          className="registrar__help2-btn"
          onClick={() => setShowHelpModal(true)}
        >
          ¿Cómo funciona?
        </button>
        <div className="registrar__font3-controls">
          <button type="button" onClick={() => setTamañoLetra(t => Math.max(0.8, t - 0.1))}>🗛-</button>
          <button type="button" onClick={() => setTamañoLetra(1)}>A</button>
          <button type="button" onClick={() => setTamañoLetra(t => Math.min(1.7, t + 0.1))}>🗚+</button>
        </div>
      </div>
      <div className="metricas-panel">
        <div className="metrica-card metrica-card--total">
          <div className="metrica-card__icon">
            <IconTotal />
          </div>
          <div className="metrica-card__content">
            <span className="metrica-card__numero">
              {cargandoMetricas ? '...' : metricas.total}
            </span>
            <span className="metrica-card__label">Total Reportadas</span>
          </div>
        </div>

        <div className="metrica-card metrica-card--proceso">
          <div className="metrica-card__icon">
            <IconProceso />
          </div>
          <div className="metrica-card__content">
            <span className="metrica-card__numero">
              {cargandoMetricas ? '...' : `${metricas.enProceso} (${porcentajeEnProceso.toFixed(2)}%)`}
            </span>
            <span className="metrica-card__label">En Proceso</span>
          </div>
        </div>

        <div className="metrica-card metrica-card--pendientes">
          <div className="metrica-card__icon">
            <IconPendientes />
          </div>
          <div className="metrica-card__content">
            <span className="metrica-card__numero">
              {cargandoMetricas ? '...' : `${metricas.pendientes} (${porcentajePendientes.toFixed(2)}%)`}
            </span>
            <span className="metrica-card__label">Pendientes</span>
          </div>
        </div>

        <div className="metrica-card metrica-card--resueltos">
          <div className="metrica-card__icon">
            <IconResueltos />
          </div>
          <div className="metrica-card__content">
            <span className="metrica-card__numero">
              {cargandoMetricas ? '...' : `${metricas.resueltos ?? 0} (${porcentajeResueltos.toFixed(2)}%)`}
            </span>
            <span className="metrica-card__label">Resueltas</span>
          </div>
        </div>
      </div>

      {!cargandoMetricas && sinIncidencias && (
        <div className="sin-incidencias-mensaje">
          <p>¡Empieza a reportar incidencias y mide tu impacto!</p>
        </div>
      )}

      <div className="seguimiento__controls">
        <div className="seguimiento__search">
          <input
            type="text"
            placeholder="Buscar por fecha, título o ubicación..."
            value={listening ? transcript : busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="seguimiento__search-input"
          />
          {browserSupportsSpeechRecognition && (
            <div className="registrar__voz3">
              <button
                type="button"
                className={`registrar__btn3--voz ${listening ? 'registrar__btn3--voz--activo' : ''}`}
                onClick={() => {
                  if (listening) {
                    SpeechRecognition.stopListening();
                    if (transcript) {
                      const busquedaLimpia = transcript.trim().replace(/\.+$/, '');
                      setBusqueda(busquedaLimpia);
                    }
                  } else {
                    resetTranscript();
                    SpeechRecognition.startListening({ language: 'es-PE', continuous: true });
                  }
                }}
              >
                {listening ? '⏹' : '🎤'}
              </button>
            </div>
          )}
        </div>

        <div className="seguimiento__filtros">
          {FILTROS_ESTADO.map(filtro => (
            <button
              key={filtro.valor}
              type="button"
              aria-pressed={filtroEstado === filtro.valor}
              className={`seguimiento__filtro-btn seguimiento__filtro-btn--${filtro.valor} ${filtroEstado === filtro.valor ? 'seguimiento__filtro-btn--active' : ''}`}
              onClick={() => setFiltroEstado(filtro.valor)}
            >
              {filtroEstado === filtro.valor && <span aria-hidden="true">✓ </span>}
              {filtro.texto}
            </button>
          ))}
        </div>
      </div>

      <div className="seguimiento__lista">
        {incidenciasFiltradas.length === 0 ? (
          <div className="seguimiento__vacio">
            <p>No se encontraron incidencias que coincidan con los filtros.</p>
          </div>
        ) : (
          <>
          <div className="seguimiento__tarjetas">
            {incidenciasPaginadas.map(incidencia => (
              <div key={incidencia.idIncidencia} className="incidencia-tarjeta">
                <div className="incidencia-tarjeta__imagen-wrapper">
                  {incidencia.urlsImagenes && incidencia.urlsImagenes.length > 0 ? (
                    <img
                      src={incidencia.urlsImagenes[0]}
                      alt={incidencia.titulo}
                      className="incidencia-tarjeta__imagen"
                    />
                  ) : (
                    <div className="incidencia-tarjeta__sin-imagen">Sin foto</div>
                  )}
                </div>
                <div className="incidencia-tarjeta__cuerpo">
                  <div className="incidencia-tarjeta__header">
                    <h3 className="incidencia-tarjeta__titulo" title={incidencia.titulo}>{incidencia.titulo}</h3>
                    <span className={`incidencia-tarjeta__estado ${CLASES_ESTADO[ESTADOS[incidencia.estado]] || ''}`}>
                      {ESTADO_LABEL[incidencia.estado] || incidencia.estado}
                    </span>
                  </div>
                  <p className="incidencia-tarjeta__fecha">Fecha: {formatearFecha(incidencia.fecha)}</p>
                  <TrazabilidadEstado estado={incidencia.estado} compacta />
                  <TextoExpandible texto={incidencia.descripcion} lineas={4} className="incidencia-tarjeta__texto" />
                  <button
                    type="button"
                    className="incidencia-tarjeta__btn-detalle"
                    onClick={() => setIncidenciaDetalle(incidencia)}
                  >
                    Ver más detalles
                  </button>
                </div>
              </div>
            ))}
          </div>
          {totalPaginas > 1 && (
            <div className="seguimiento__paginacion">
              <button
                className="seguimiento__paginacion-btn"
                onClick={() => setPaginaActual(p => Math.max(1, p - 1))}
                disabled={paginaActual === 1}
              >
                Anterior
              </button>
              <span className="seguimiento__paginacion-info">
                Página {paginaActual} de {totalPaginas}
              </span>
              <button
                className="seguimiento__paginacion-btn"
                onClick={() => setPaginaActual(p => Math.min(totalPaginas, p + 1))}
                disabled={paginaActual === totalPaginas}
              >
                Siguiente
              </button>
            </div>
          )}
          </>
        )}
      </div>
      {showHelpModal && <HelpModal onClose={() => setShowHelpModal(false)} fontScale={tamañoLetra} />}
      {incidenciaDetalle && (
        <div className="detalle-modal-overlay" onClick={() => setIncidenciaDetalle(null)}>
          <div className="detalle-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="detalle-modal__cerrar"
              onClick={() => setIncidenciaDetalle(null)}
            >
              ×
            </button>
            <h3 className="detalle-modal__titulo">{incidenciaDetalle.titulo}</h3>
            <span className={`incidencia-tarjeta__estado ${CLASES_ESTADO[ESTADOS[incidenciaDetalle.estado]] || ''}`}>
              {ESTADO_LABEL[incidenciaDetalle.estado] || incidenciaDetalle.estado}
            </span>
            <TrazabilidadEstado estado={incidenciaDetalle.estado} />
            <p><strong>Fecha:</strong> {formatearFecha(incidenciaDetalle.fecha)}</p>
            <div className="detalle-modal__descripcion">
              <strong>Descripción:</strong>
              <TextoExpandible texto={incidenciaDetalle.descripcion} lineas={3} />
            </div>
            <p><strong>Ubicación:</strong> {incidenciaDetalle.direccionTexto ?? 'No se sabe'}</p>
            {incidenciaDetalle.latitud != null && incidenciaDetalle.longitud != null && (
              <>
                <p><strong>Latitud:</strong> {Number(incidenciaDetalle.latitud).toFixed(6)}</p>
                <p><strong>Longitud:</strong> {Number(incidenciaDetalle.longitud).toFixed(6)}</p>
              </>
            )}

            {/* Todas las imágenes */}
            {incidenciaDetalle.urlsImagenes && incidenciaDetalle.urlsImagenes.length > 0 && (
              <div className="detalle-modal__imagenes">
                {incidenciaDetalle.urlsImagenes.map((url, index) => (
                  <img
                    key={index}
                    src={url}
                    alt={`Foto ${index + 1}`}
                    className="detalle-modal__imagen"
                  />
                ))}
              </div>
            )}

            {/* Atención de la incidencia (cuadrilla, evidencia e historial) */}
            {incidenciaDetalle.idIncidencia && !['demo-token', 'demo-token-admin'].includes(localStorage.getItem('token')) && (
              <>
                <div className="atencion">
                  <h4 className="atencion__titulo">Atención</h4>
                  {incidenciaDetalle.cuadrillaNombre ? (
                    <p>
                      <strong>Atendida por:</strong> {incidenciaDetalle.cuadrillaNombre}
                      {incidenciaDetalle.cuadrillaZona ? ` (${incidenciaDetalle.cuadrillaZona})` : ''}
                    </p>
                  ) : (
                    <p>Tu reporte está en espera de que se le asigne una cuadrilla.</p>
                  )}
                  {incidenciaDetalle.fechaResolucion && (
                    <p><strong>Resuelta el:</strong> {formatearFechaHora(incidenciaDetalle.fechaResolucion)}</p>
                  )}
                  {incidenciaDetalle.urlsEvidencias?.length > 0 && (
                    <>
                      <p><strong>Así quedó el lugar:</strong></p>
                      <div className="atencion__evidencias">
                        {incidenciaDetalle.urlsEvidencias.map((url, index) => (
                          <img key={url} src={url} alt={`Trabajo terminado, foto ${index + 1}`} />
                        ))}
                      </div>
                    </>
                  )}
                </div>
                <HistorialIncidencia key={incidenciaDetalle.idIncidencia} incidencia={incidenciaDetalle} />
              </>
            )}
          </div>
        </div>
      )}
    </main>
  )
}
