import React from 'react';
import MS from '../../../shared/ui/MaterialSymbol';
import { C } from '../../pages/dashboard/model/constants';
import type { 
  SmartAgentWidget, 
  SmartAgentUserItem, 
  SmartAgentCalendarEventItem, 
  SmartAgentTaskItem, 
  SmartAgentBoardItem,
  SmartAgentMeetingCreatedData,
  SmartAgentReminderSetData,
  SmartAgentTaskCreatedData,
  SmartAgentActionConfirmationData,
  SmartAgentUsersListData,
  SmartAgentTaskListData,
  SmartAgentCalendarEventsData,
  SmartAgentBoardListData,
  SmartAgentActionItem,
} from '../../pages/alemai/smart-agent/types';

interface SmartAgentWidgetRendererProps {
  widget: SmartAgentWidget;
  onConfirm?: () => void;
  onCancel?: () => void;
}

export const SmartAgentWidgetRenderer: React.FC<SmartAgentWidgetRendererProps> = ({ 
  widget, 
  onConfirm, 
  onCancel 
}) => {
  if (!widget || !widget.type) return null;

  const renderActionConfirmation = (data: SmartAgentActionConfirmationData) => {
    const actions = data?.actions || data?.planned_actions || [];
    return (
      <div style={styles.confirmationCard}>
        <div style={styles.confirmationHeader}>
          <MS name="info" size={24} color={C.blue} />
          <div style={styles.successTitleInfo}>
            <div style={styles.successTitle}>Требуется подтверждение</div>
            <div style={styles.successSubtitle}>{widget.title || 'Выполнить действие?'}</div>
          </div>
        </div>
        <div style={styles.confirmationBody}>
          {actions.map((action: SmartAgentActionItem | string, index: number) => (
            <div key={index} style={styles.actionItem}>
              <MS name="chevron_right" size={18} color={C.inkMuted} />
              <span>{typeof action === 'string' ? action : action.summary || action.tool}</span>
            </div>
          ))}
          <div style={styles.buttonGroup}>
            <button onClick={onCancel} style={{ ...styles.secondaryButton, flex: 1 }}>
              Отмена
            </button>
            <button onClick={onConfirm} style={{ ...styles.primaryButton, flex: 1 }}>
              Подтвердить
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderActionCancelled = () => {
    return (
      <div style={{ ...styles.successCard, border: '1px dashed #EF4444' }}>
        <div style={{ ...styles.successHeader, background: '#FEF2F2' }}>
          <div style={{ ...styles.successIcon, background: '#EF4444' }}>
             <MS name="close" size={24} color="#fff" />
          </div>
          <div style={styles.successTitleInfo}>
            <div style={styles.successTitle}>Действие отменено</div>
          </div>
        </div>
      </div>
    );
  };

  const renderUserList = (data: SmartAgentUsersListData) => {
    const users: SmartAgentUserItem[] = Array.isArray(data) ? data : data?.users || [];
    if (users.length === 0) return null;

    return (
      <div style={styles.listContainer}>
        {widget.title && <div style={styles.widgetTitle}>{widget.title}</div>}
        <div style={styles.itemsGrid}>
          {users.map((user, index) => (
            <div key={user.id || index} style={styles.itemCard}>
              <div style={styles.avatarContainer}>
                {user.avatar ? (
                  <img src={user.avatar} alt={user.name} style={styles.avatarImage} />
                ) : (
                  <div style={styles.avatarPlaceholder}>
                    {user.name?.charAt(0) || '?'}
                  </div>
                )}
              </div>
              <div style={styles.itemInfo}>
                <div style={styles.itemName}>{user.name}</div>
                <div style={styles.itemSubtitle}>{user.position || user.email}</div>
              </div>
              <button style={styles.actionButton}>
                <MS name="chat" size={18} color={C.blue} />
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderTaskList = (data: SmartAgentTaskListData) => {
    const tasks: SmartAgentTaskItem[] = Array.isArray(data) ? data : data?.tasks || [];
    if (tasks.length === 0) return null;

    return (
      <div style={styles.listContainer}>
        {widget.title && <div style={styles.widgetTitle}>{widget.title}</div>}
        <div style={styles.itemsGrid}>
          {tasks.map((task, index) => (
            <div key={task.id || index} style={styles.itemCard}>
              <div style={styles.iconContainer}>
                <MS name="description" size={20} color={C.blue} />
              </div>
              <div style={styles.itemInfo}>
                <div style={styles.itemName}>{task.title}</div>
                <div style={styles.itemSubtitle}>
                  {task.priority && <span style={{ ...styles.priorityTag, color: getPriorityColor(task.priority) }}>{task.priority.toUpperCase()}</span>}
                  {task.due_at && ` • До ${new Date(task.due_at).toLocaleDateString()}`}
                </div>
              </div>
              {task.view_url && (
                <a href={task.view_url} target="_blank" rel="noreferrer" style={styles.actionButton}>
                  <MS name="open_in_new" size={18} color={C.blue} />
                </a>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderCalendarEvents = (data: SmartAgentCalendarEventsData) => {
    const events: SmartAgentCalendarEventItem[] = Array.isArray(data) ? data : data?.events || [];
    if (events.length === 0) return null;

    return (
      <div style={styles.listContainer}>
        {widget.title && <div style={styles.widgetTitle}>{widget.title}</div>}
        <div style={styles.itemsGrid}>
          {events.map((event, index) => (
            <div key={event.id || index} style={styles.itemCard}>
              <div style={{ ...styles.iconContainer, background: event.color || C.blue, opacity: 0.1 }}>
                <MS name="calendar_today" size={20} color={event.color || C.blue} />
              </div>
              <div style={styles.itemInfo}>
                <div style={styles.itemName}>{event.title}</div>
                <div style={styles.itemSubtitle}>
                  {event.start && `${new Date(event.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${new Date(event.end!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderMeetingCreated = (data: SmartAgentMeetingCreatedData) => {
    return (
      <div style={styles.successCard}>
        <div style={styles.successHeader}>
          <div style={styles.successIcon}>
             <MS name="video_call" size={24} color="#fff" />
          </div>
          <div style={styles.successTitleInfo}>
            <div style={styles.successTitle}>Встреча создана</div>
            <div style={styles.successSubtitle}>{data.title}</div>
          </div>
        </div>
        <div style={styles.successBody}>
          <div style={styles.detailRow}>
            <MS name="schedule" size={16} color={C.inkMuted} />
            <span>{new Date(data.from!).toLocaleString()} - {new Date(data.to!).toLocaleTimeString()}</span>
          </div>
          {data.url && (
            <a href={data.url} target="_blank" rel="noreferrer" style={styles.ctaButton}>
              <MS name="open_in_new" size={18} color="#fff" />
              <span>Присоединиться</span>
            </a>
          )}
        </div>
      </div>
    );
  };

  const renderTaskCreated = (data: SmartAgentTaskCreatedData) => {
    return (
      <div style={styles.successCard}>
        <div style={styles.successHeader}>
          <div style={{ ...styles.successIcon, background: C.blue }}>
             <MS name="check_circle" size={24} color="#fff" />
          </div>
          <div style={styles.successTitleInfo}>
            <div style={styles.successTitle}>Задача создана</div>
            <div style={styles.successSubtitle}>{data.title}</div>
          </div>
        </div>
        <div style={styles.successBody}>
          {data.view_url && (
            <a href={data.view_url} target="_blank" rel="noreferrer" style={styles.ctaButton}>
              <MS name="visibility" size={18} color="#fff" />
              <span>Посмотреть задачу</span>
            </a>
          )}
        </div>
      </div>
    );
  };

  const renderReminderSet = (data: SmartAgentReminderSetData) => {
    return (
      <div style={styles.successCard}>
        <div style={styles.successHeader}>
          <div style={{ ...styles.successIcon, background: '#F59E0B' }}>
             <MS name="notifications" size={24} color="#fff" />
          </div>
          <div style={styles.successTitleInfo}>
            <div style={styles.successTitle}>Напоминание установлено</div>
            <div style={styles.successSubtitle}>{data.event_title}</div>
          </div>
        </div>
        <div style={styles.successBody}>
          <div style={styles.detailRow}>
            <MS name="timer" size={16} color={C.inkMuted} />
            <span>За {data.minutes_before} минут</span>
          </div>
        </div>
      </div>
    );
  };

  const renderBoardList = (data: SmartAgentBoardListData) => {
    const boards: SmartAgentBoardItem[] = Array.isArray(data) ? data : data?.boards || [];
    if (boards.length === 0) return null;

    return (
      <div style={styles.listContainer}>
        {widget.title && <div style={styles.widgetTitle}>{widget.title}</div>}
        <div style={styles.itemsGrid}>
          {boards.map((board, index) => (
            <div key={board.id || index} style={styles.itemCard}>
              <div style={styles.iconContainer}>
                <MS name="dashboard_customize" size={20} color={C.blue} />
              </div>
              <div style={styles.itemInfo}>
                <div style={styles.itemName}>{board.name}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  switch (widget.type) {
    case 'action_confirmation':
      return renderActionConfirmation(widget.data as SmartAgentActionConfirmationData);
    case 'action_cancelled':
      return renderActionCancelled();
    case 'user_list':
      return renderUserList(widget.data as SmartAgentUsersListData);
    case 'task_list':
      return renderTaskList(widget.data as SmartAgentTaskListData);
    case 'calendar_events':
      return renderCalendarEvents(widget.data as SmartAgentCalendarEventsData);
    case 'meeting_created':
      return renderMeetingCreated(widget.data as SmartAgentMeetingCreatedData);
    case 'task_created':
      return renderTaskCreated(widget.data as SmartAgentTaskCreatedData);
    case 'reminder_set':
      return renderReminderSet(widget.data as SmartAgentReminderSetData);
    case 'board_list':
      return renderBoardList(widget.data as SmartAgentBoardListData);
    default:
      return (
        <div style={styles.genericWidget}>
          {widget.title && <div style={styles.widgetTitle}>{widget.title}</div>}
          <pre style={styles.debugData}>{JSON.stringify(widget.data, null, 2)}</pre>
        </div>
      );
  }
};

const getPriorityColor = (priority: string) => {
  switch (priority.toLowerCase()) {
    case 'high': return '#EF4444';
    case 'medium': return '#F59E0B';
    case 'low': return '#10B981';
    default: return C.blue;
  }
};

const styles: Record<string, React.CSSProperties> = {
  listContainer: {
    marginTop: 12,
    background: '#fff',
    borderRadius: 16,
    border: `1px solid ${C.borderLight}`,
    overflow: 'hidden',
    boxShadow: '0 4px 14px rgba(0,0,0,0.05)',
  },
  widgetTitle: {
    padding: '12px 16px',
    borderBottom: `1px solid ${C.borderLight}`,
    fontSize: 13,
    fontWeight: 700,
    color: C.ink,
    background: '#F9FAFB',
  },
  itemsGrid: {
    display: 'grid',
    gap: 1,
    background: C.borderLight,
  },
  itemCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 16px',
    background: '#fff',
    transition: 'background 0.2s ease',
  },
  avatarContainer: {
    width: 38,
    height: 38,
    borderRadius: '50%',
    overflow: 'hidden',
    flexShrink: 0,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  avatarPlaceholder: {
    width: '100%',
    height: '100%',
    background: C.blue,
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 16,
    fontWeight: 700,
  },
  iconContainer: {
    width: 38,
    height: 38,
    borderRadius: 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#F0F7FF',
    flexShrink: 0,
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
  },
  itemName: {
    fontSize: 14,
    fontWeight: 600,
    color: C.ink,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  itemSubtitle: {
    fontSize: 12,
    color: C.inkMuted,
    marginTop: 2,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  actionButton: {
    width: 34,
    height: 34,
    borderRadius: 8,
    border: 'none',
    background: '#F3F4F6',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    color: C.blue,
  },
  priorityTag: {
    fontWeight: 700,
    fontSize: 10,
  },
  successCard: {
    marginTop: 12,
    background: '#fff',
    borderRadius: 16,
    border: `1px solid ${C.borderLight}`,
    overflow: 'hidden',
    boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
    width: '100%',
    maxWidth: 320,
  },
  successHeader: {
    padding: '16px',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    background: 'linear-gradient(135deg, #F8FAFC 0%, #F1F5F9 100%)',
    borderBottom: `1px solid ${C.borderLight}`,
  },
  successIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    background: '#10B981',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 12px rgba(16,185,129,0.2)',
  },
  successTitleInfo: {
    flex: 1,
    minWidth: 0,
  },
  successTitle: {
    fontSize: 12,
    fontWeight: 800,
    color: C.inkMuted,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  successSubtitle: {
    fontSize: 15,
    fontWeight: 700,
    color: C.ink,
    marginTop: 2,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  successBody: {
    padding: '16px',
    display: 'grid',
    gap: 14,
  },
  detailRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    color: C.ink,
  },
  ctaButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 42,
    borderRadius: 12,
    background: C.blue,
    color: '#fff',
    textDecoration: 'none',
    fontSize: 14,
    fontWeight: 700,
    transition: 'transform 0.2s ease, box-shadow 0.2s ease',
    boxShadow: `0 8px 16px ${C.blue}33`,
  },
  genericWidget: {
    marginTop: 12,
    padding: 16,
    background: '#F9FAFB',
    borderRadius: 12,
    border: `1px solid ${C.borderLight}`,
  },
  debugData: {
    fontSize: 10,
    color: C.inkMuted,
    overflowX: 'auto',
    marginTop: 8,
    padding: 8,
    background: '#fff',
    borderRadius: 4,
  },
  confirmationCard: {
    marginTop: 12,
    background: '#fff',
    borderRadius: 16,
    border: `1px solid ${C.blue}44`,
    overflow: 'hidden',
    boxShadow: '0 8px 24px rgba(46,120,246,0.15)',
    width: '100%',
    maxWidth: 320,
  },
  confirmationHeader: {
    padding: '16px',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    background: '#F0F7FF',
    borderBottom: `1px solid ${C.blue}22`,
  },
  confirmationBody: {
    padding: '16px',
    display: 'grid',
    gap: 12,
  },
  actionItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    color: C.ink,
    background: '#F9FAFB',
    padding: '8px 10px',
    borderRadius: 8,
  },
  buttonGroup: {
    display: 'flex',
    gap: 10,
    marginTop: 8,
  },
  primaryButton: {
    height: 38,
    borderRadius: 10,
    background: C.blue,
    color: '#fff',
    border: 'none',
    fontSize: 13,
    fontWeight: 700,
    cursor: 'pointer',
  },
  secondaryButton: {
    height: 38,
    borderRadius: 10,
    background: '#F3F4F6',
    color: C.ink,
    border: 'none',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  }
};
