import { useState, useEffect } from 'react'
import { ArrowRight } from 'lucide-react'
import { Modal, Field } from './UI'
import { ESTOQUES } from '../lib/estoques'

// Move um item (todos os itens ou só uma parte) do estoque em que ele está para outro estoque.
// `item` é uma linha de /itens (um item NUM estoque). `onConfirm` recebe { para_estoque, todos } ou { para_estoque, quantidade }.
export default function MoverEstoqueModal({ open, onClose, item, onConfirm }) {
  const origem   = item?.estoque
  const saldo    = Math.round(Number(item?.saldo) || 0)
  const destinos = ESTOQUES.filter(e => e !== origem)

  const [destino, setDestino]   = useState('')
  const [modo, setModo]         = useState('todos')   // 'todos' | 'alguns'
  const [qtd, setQtd]           = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    if (open) { setDestino(destinos[0]); setModo('todos'); setQtd(''); setEnviando(false) }
  }, [open, item])

  const enviar = modo === 'todos' ? saldo : Number(qtd)
  const erro =
    saldo < 1                                          ? 'Não há saldo neste estoque para mover.' :
    modo === 'alguns' && !(Number.isInteger(enviar) && enviar >= 1) ? 'Informe a quantidade a mover.' :
    enviar > saldo                                     ? `O saldo disponível é ${saldo}.` : ''
  const mostrarErro = erro && (saldo < 1 || qtd !== '')

  async function confirmar() {
    if (erro || enviando) return
    setEnviando(true)
    try {
      await onConfirm(modo === 'todos' ? { para_estoque: destino, todos: true } : { para_estoque: destino, quantidade: enviar })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Mover item de estoque" width="max-w-md">
      <div className="flex flex-col gap-4">
        <div className="bg-slate-50 rounded-lg p-3">
          <p className="font-semibold text-slate-800 text-sm">{item?.nome}</p>
          <p className="text-xs text-slate-500 mt-0.5">Em {origem}: <strong>{saldo}</strong> {item?.unidade}</p>
        </div>

        <Field label="Mover para" required>
          <select className="input" value={destino} onChange={e => setDestino(e.target.value)}>
            {destinos.map(d => <option key={d}>{d}</option>)}
          </select>
        </Field>

        <div className="flex flex-col gap-2">
          <span className="label">Quantidade</span>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="radio" name="modo-mover" className="accent-[#07635b]"
              checked={modo === 'todos'} onChange={() => setModo('todos')} />
            Enviar todos ({saldo})
          </label>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="radio" name="modo-mover" className="accent-[#07635b]"
              checked={modo === 'alguns'} onChange={() => setModo('alguns')} />
            Enviar alguns
            <input type="number" min="1" max={saldo} step="1" placeholder="Qtd" className="input !w-28 !py-1"
              value={qtd} onFocus={() => setModo('alguns')}
              onChange={e => { setModo('alguns'); setQtd(e.target.value === '' ? '' : Math.floor(Number(e.target.value))) }} />
          </label>
          {mostrarErro && <p className="text-xs text-red-500">{erro}</p>}
        </div>

        {!erro && (
          <p className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap">
            <strong>{saldo - enviar}</strong> ficam em {origem} <ArrowRight size={12} /> <strong>{enviar}</strong> vão para {destino}
          </p>
        )}

        <div className="flex gap-2 justify-end pt-1">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="button" className="btn-primary" disabled={!!erro || enviando} onClick={confirmar}>
            {enviando ? 'Movendo...' : 'Mover'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
