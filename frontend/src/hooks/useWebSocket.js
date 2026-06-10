import { useEffect, useRef } from 'react'
import { Client } from '@stomp/stompjs'
import SockJS from 'sockjs-client'

/**
 * Connects to the Spring STOMP WebSocket endpoint and subscribes to topics.
 *
 * The callback is stored in a ref so changing it never causes a reconnect.
 * The connection only re-establishes when `enabled` or the topics list changes.
 *
 * @param {string[]} topics    — destinations to subscribe, e.g. ['/topic/slots/1']
 * @param {function} onMessage — called with parsed JSON body on each message
 * @param {boolean}  enabled   — set false to skip connection
 */
export function useWebSocket(topics, onMessage, enabled = true) {
  const clientRef    = useRef(null)
  const callbackRef  = useRef(onMessage)

  // Always point to the latest callback without causing re-subscription
  callbackRef.current = onMessage

  useEffect(() => {
    if (!enabled || topics.length === 0) return

    const wsUrl = (import.meta.env.VITE_BACKEND_URL || 'http://localhost:8080') + '/ws'
    const client = new Client({
      webSocketFactory: () => new SockJS(wsUrl),
      reconnectDelay: 10000,
      onConnect: () => {
        topics.forEach(topic =>
          client.subscribe(topic, (frame) => {
            try {
              callbackRef.current(JSON.parse(frame.body))
            } catch {
              callbackRef.current(frame.body)
            }
          })
        )
      },
      onStompError:    () => {},
      onWebSocketError: () => {},
    })
    client.activate()
    clientRef.current = client

    return () => { client.deactivate() }
  }, [enabled, topics.join(',')]) // callback intentionally excluded — ref handles it

  return clientRef
}
