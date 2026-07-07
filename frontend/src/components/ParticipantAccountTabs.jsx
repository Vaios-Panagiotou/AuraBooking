import DashboardTabs from './DashboardTabs'

export default function ParticipantAccountTabs({unreadCount = 0}) {
  return <DashboardTabs role="participant" unreadCount={unreadCount} />
}
