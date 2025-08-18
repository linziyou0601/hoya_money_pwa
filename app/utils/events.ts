/**
 * 全域事件系統，用於解決循環依賴問題
 * 
 * @description 提供簡單的事件發佈/訂閱機制，讓不同模組之間可以解耦通信
 */

type EventCallback = (...args: unknown[]) => void | Promise<void>
type EventMap = Record<string, EventCallback[]>

class EventBus {
  private events: EventMap = {}

  /**
   * 訂閱事件
   */
  on(event: string, callback: EventCallback): void {
    if (!this.events[event]) {
      this.events[event] = []
    }
    this.events[event].push(callback)
  }

  /**
   * 取消訂閱事件
   */
  off(event: string, callback: EventCallback): void {
    if (!this.events[event]) return
    
    const index = this.events[event].indexOf(callback)
    if (index > -1) {
      this.events[event].splice(index, 1)
    }
  }

  /**
   * 發佈事件
   */
  emit(event: string, ...args: unknown[]): void {
    if (!this.events[event]) return
    
    this.events[event].forEach(callback => {
      try {
        callback(...args)
      } catch (error) {
        console.error(`Event callback error for "${event}":`, error)
      }
    })
  }

  /**
   * 發佈事件並等待所有回調完成
   */
  async emitAsync(event: string, ...args: unknown[]): Promise<void> {
    if (!this.events[event]) return
    
    const promises = this.events[event].map(callback => {
      try {
        const result = callback(...args)
        return result instanceof Promise ? result : Promise.resolve()
      } catch (error) {
        console.error(`Event callback error for "${event}":`, error)
        return Promise.resolve()
      }
    })
    
    await Promise.all(promises)
  }

  /**
   * 清除所有事件監聽器
   */
  clear(): void {
    this.events = {}
  }
}

// 全域事件總線實例
export const eventBus = new EventBus()

// 常用事件常數
export const APP_EVENTS = {
  RELOAD_LEDGER_DATA: 'database:reloadLedgerData',
  RELOAD_TRANSACTION_DATA: 'data:reloadTransactionData',
  SWITCH_DATABASE_USER: 'database:switchUser',
} as const
