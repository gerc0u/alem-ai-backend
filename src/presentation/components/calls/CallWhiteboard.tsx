import React, { useEffect, useRef, useState, useCallback, type CSSProperties } from 'react'
import { X, Trash2, Eraser, Pen, Square, Circle, ArrowUpRight, Type, StickyNote, Presentation } from 'lucide-react'
import { Room, RoomEvent, Participant } from 'livekit-client'


interface Point {
  x: number
  y: number
}

interface Stroke {
  id: string
  points: Point[]
  color: string
  width: number
  isEraser: boolean
}

interface WhiteboardProps {
  room: Room
  onClose: () => void
  currentUserName: string
}

export default function CallWhiteboard({ room, onClose, currentUserName }: WhiteboardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [tool, setTool] = useState<'pen' | 'eraser' | 'rect' | 'circle' | 'arrow' | 'text' | 'sticky'>('pen')
  const [color, setColor] = useState('#3088FF')
  const lineWidth = 3

  
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const currentLocalStrokeRef = useRef<Stroke | null>(null)
  const remoteStrokesRef = useRef<Map<string, Stroke>>(new Map())

  const drawAll = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    
    // Set background (dark)
    ctx.fillStyle = '#1A1D26'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    const drawStroke = (stroke: Stroke) => {
      if (stroke.points.length < 2) return
      ctx.beginPath()
      ctx.strokeStyle = stroke.isEraser ? '#1A1D26' : stroke.color
      ctx.lineWidth = stroke.width
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      
      const p1 = stroke.points[0]
      ctx.moveTo(p1.x * canvas.width, p1.y * canvas.height)
      
      for (let i = 1; i < stroke.points.length; i++) {
        const p = stroke.points[i]
        ctx.lineTo(p.x * canvas.width, p.y * canvas.height)
      }
      ctx.stroke()
    }

    // Draw finished strokes
    strokes.forEach(drawStroke)
    
    // Draw remote active strokes
    remoteStrokesRef.current.forEach(drawStroke)

    // Draw local active stroke
    if (currentLocalStrokeRef.current) {
      drawStroke(currentLocalStrokeRef.current)
    }
  }, [strokes])

  const sendSnapshot = useCallback((targetIdentity?: string) => {
      const payload = {
          version: '2.0',
          type: 'whiteboard_snapshot',
          sender_id: room.localParticipant.identity,
          payload: {
              elements: strokes, // Simplified
              background: 'none',
              brush_config: { pen_width: lineWidth, eraser_width: 22 }
          }
      }
      const encoder = new TextEncoder()
      const data = encoder.encode(JSON.stringify(payload))
      void room.localParticipant.publishData(data, { 
          reliable: true, 
          topic: 'alem.whiteboard',
          destinationIdentities: targetIdentity ? [targetIdentity] : undefined
      })
  }, [room, strokes, lineWidth])

  // Request snapshot on mount
  useEffect(() => {
    const notifyOpen = () => {
      const encoder = new TextEncoder()
      const data = encoder.encode(JSON.stringify({
        version: '2.0',
        type: 'whiteboard_open',
        sender_id: room.localParticipant.identity,
        payload: {}
      }))
      void room.localParticipant.publishData(data, { 
        reliable: true, 
        topic: 'alem.whiteboard' 
      })
    }

    const requestSnapshot = () => {
      const encoder = new TextEncoder()
      const data = encoder.encode(JSON.stringify({
        version: '2.0',
        type: 'whiteboard_snapshot_request',
        sender_id: room.localParticipant.identity,
        payload: {}
      }))
      void room.localParticipant.publishData(data, { 
        reliable: true, 
        topic: 'alem.whiteboard' 
      })
    }
    
    notifyOpen()
    requestSnapshot()

    const handleData = (payload: Uint8Array, participant?: Participant, _kind?: unknown, topic?: string) => {
      if (topic !== 'alem.whiteboard') return
      
      try {
        const text = new TextDecoder().decode(payload)
        const data = JSON.parse(text)
        const body = data.payload || {}
        
        if (data.type === 'whiteboard_snapshot' && body.elements) {
          // In a real app we'd parse elements.
          console.log('Received whiteboard snapshot')
        }
        
        if (data.type === 'draw_event' && participant) {
          const { event_type, stroke_id, x, y, is_eraser, color, width } = body
          
          if (event_type === 'start') {
            const newStroke: Stroke = {
              id: stroke_id || `${participant.identity}_${Date.now()}`,
              points: [{ x, y }],
              color: color || '#FFFFFF',
              width: width || 3,
              isEraser: !!is_eraser
            }
            remoteStrokesRef.current.set(newStroke.id, newStroke)
          } else if (event_type === 'move') {
            const stroke = remoteStrokesRef.current.get(stroke_id)
            if (stroke) {
              stroke.points.push({ x, y })
            }
          } else if (event_type === 'end') {
            const stroke = remoteStrokesRef.current.get(stroke_id)
            if (stroke) {
              setStrokes(prev => [...prev, stroke])
              remoteStrokesRef.current.delete(stroke_id)
            }
          } else if (event_type === 'clear_all') {
            setStrokes([])
            remoteStrokesRef.current.clear()
          }
          
          drawAll()
        }

        if (data.type === 'whiteboard_snapshot_request' && participant) {
            sendSnapshot(participant.identity)
        }

      } catch (e) {
        console.error('Error parsing whiteboard data', e)
      }
    }

    room.on(RoomEvent.DataReceived, handleData)
    return () => {
      room.off(RoomEvent.DataReceived, handleData)
    }
  }, [room, drawAll, sendSnapshot])

  const broadcastDrawEvent = (eventType: 'start' | 'move' | 'end', x: number, y: number, strokeId: string) => {
    const dataObj = {
      version: '2.0',
      type: 'draw_event',
      sender_id: room.localParticipant.identity,
      payload: {
        event_type: eventType,
        stroke_id: strokeId,
        x, 
        y,
        is_eraser: tool === 'eraser',
        color: color,
        width: lineWidth
      }
    }
    const encoder = new TextEncoder()
    const data = encoder.encode(JSON.stringify(dataObj))
    void room.localParticipant.publishData(data, { 
      reliable: eventType !== 'move', 
      topic: 'alem.whiteboard' 
    })
  }


  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current
      if (canvas && canvas.parentElement) {
        canvas.width = canvas.parentElement.clientWidth
        canvas.height = canvas.parentElement.clientHeight
        drawAll()
      }
    }
    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [drawAll])

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current
    if (!canvas) return
    
    const rect = canvas.getBoundingClientRect()
    let clientX, clientY
    if ('touches' in e) {
      clientX = e.touches[0].clientX
      clientY = e.touches[0].clientY
    } else {
      clientX = e.clientX
      clientY = e.clientY
    }
    
    const x = (clientX - rect.left) / canvas.width
    const y = (clientY - rect.top) / canvas.height
    
    const strokeId = `${room.localParticipant.identity}_${Date.now()}`
    const newStroke: Stroke = {
      id: strokeId,
      points: [{ x, y }],
      color,
      width: lineWidth,
      isEraser: tool === 'eraser'
    }
    
    currentLocalStrokeRef.current = newStroke
    setIsDrawing(true)
    broadcastDrawEvent('start', x, y, strokeId)
    drawAll()
  }

  const drawMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !currentLocalStrokeRef.current) return
    
    const canvas = canvasRef.current
    if (!canvas) return
    
    const rect = canvas.getBoundingClientRect()
    let clientX, clientY
    if ('touches' in e) {
      clientX = e.touches[0].clientX
      clientY = e.touches[0].clientY
    } else {
      clientX = e.clientX
      clientY = e.clientY
    }
    
    const x = (clientX - rect.left) / canvas.width
    const y = (clientY - rect.top) / canvas.height
    
    currentLocalStrokeRef.current.points.push({ x, y })
    broadcastDrawEvent('move', x, y, currentLocalStrokeRef.current.id)
    drawAll()
  }

  const stopDrawing = () => {
    if (!isDrawing || !currentLocalStrokeRef.current) return
    
    const stroke = currentLocalStrokeRef.current
    setStrokes(prev => [...prev, stroke])
    
    const lastPoint = stroke.points[stroke.points.length - 1]
    broadcastDrawEvent('end', lastPoint.x, lastPoint.y, stroke.id)
    
    currentLocalStrokeRef.current = null
    setIsDrawing(false)
    drawAll()
  }

  const clearAll = () => {
    setStrokes([])
    remoteStrokesRef.current.clear()
    
    const encoder = new TextEncoder()
    const data = encoder.encode(JSON.stringify({
      version: '2.0',
      type: 'clear_all',
      sender_id: room.localParticipant.identity,
      payload: {}
    }))
    void room.localParticipant.publishData(data, { reliable: true, topic: 'alem.whiteboard' })
    drawAll()
  }

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 100,
      background: '#0F121A',
      display: 'flex',
      flexDirection: 'column',
      color: '#FFFFFF'
    }}>
      {/* Header */}
      <div style={{
        height: 64,
        padding: '0 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        background: '#151924'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Presentation size={24} style={{ color: '#3088FF' }} />
          <span style={{ fontWeight: 700, fontSize: 18 }}>Интерактивная доска ({currentUserName})</span>

        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button onClick={clearAll} style={toolButtonStyle}>
            <Trash2 size={20} />
          </button>
          <button onClick={onClose} style={{ ...toolButtonStyle, background: '#F43F5E' }}>
            <X size={20} />
          </button>
        </div>
      </div>

      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={drawMove}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={drawMove}
          onTouchEnd={stopDrawing}
          style={{ cursor: tool === 'pen' ? 'crosshair' : 'default', touchAction: 'none' }}
        />

        {/* Floating Toolbar */}
        <div style={{
          position: 'absolute',
          bottom: 24,
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(21, 25, 36, 0.9)',
          backdropFilter: 'blur(12px)',
          padding: '8px',
          borderRadius: 16,
          display: 'flex',
          gap: 8,
          border: '1px solid rgba(255,255,255,0.1)',
          boxShadow: '0 16px 32px rgba(0,0,0,0.4)'
        }}>
          <ToolButton active={tool === 'pen'} onClick={() => setTool('pen')} icon={<Pen size={20} />} />
          <ToolButton active={tool === 'eraser'} onClick={() => setTool('eraser')} icon={<Eraser size={20} />} />
          <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,0.1)', margin: 'auto 4px' }} />
          <ToolButton active={tool === 'rect'} onClick={() => setTool('rect')} icon={<Square size={20} />} />
          <ToolButton active={tool === 'circle'} onClick={() => setTool('circle')} icon={<Circle size={20} />} />
          <ToolButton active={tool === 'arrow'} onClick={() => setTool('arrow')} icon={<ArrowUpRight size={20} />} />
          <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,0.1)', margin: 'auto 4px' }} />
          <ToolButton active={tool === 'text'} onClick={() => setTool('text')} icon={<Type size={20} />} />
          <ToolButton active={tool === 'sticky'} onClick={() => setTool('sticky')} icon={<StickyNote size={20} />} />
          <div style={{ width: 1, height: 24, background: 'rgba(255,255,255,0.1)', margin: 'auto 4px' }} />
          <ColorPicker color={color} onChange={setColor} />
        </div>
      </div>
    </div>
  )
}

function ToolButton({ active, onClick, icon }: { active: boolean, onClick: () => void, icon: React.ReactNode }) {
  return (
    <button onClick={onClick} style={{
      width: 44,
      height: 44,
      borderRadius: 12,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: active ? '#3088FF' : 'transparent',
      color: '#FFFFFF',
      border: 'none',
      cursor: 'pointer',
      transition: 'all 0.2s ease'
    }}>
      {icon}
    </button>
  )
}

function ColorPicker({ color, onChange }: { color: string, onChange: (c: string) => void }) {
  const colors = ['#3088FF', '#F43F5E', '#10B981', '#F59E0B', '#FFFFFF', '#000000']
  return (
    <div style={{ display: 'flex', gap: 4, alignItems: 'center', padding: '0 4px' }}>
      {colors.map(c => (
        <button key={c} onClick={() => onChange(c)} style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          background: c,
          border: color === c ? '2px solid #FFFFFF' : 'none',
          cursor: 'pointer'
        }} />
      ))}
    </div>
  )
}

const toolButtonStyle: CSSProperties = {
  width: 40,
  height: 40,
  borderRadius: 10,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'rgba(255,255,255,0.05)',
  border: 'none',
  color: '#FFFFFF',
  cursor: 'pointer'
}
