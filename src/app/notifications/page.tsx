import type { Metadata } from "next";
import { NotificationIcon } from "@/components/icons/shell-icons";
import { NotificationsActions, NotificationsList } from "@/components/notifications/notifications-view";
import { ContentPage } from "@/components/shell/content-page";

export const metadata: Metadata = { title: "Notifications" };

// Role-dependent content (guest prompt vs list) renders on the client from useViewer().
export default function NotificationsPage() {
  return (
    <ContentPage
      title="Notifications"
      description="New posts, replies and likes"
      icon={<NotificationIcon className="h-[22px] w-[22px]" strokeWidth={2} />}
      actions={<NotificationsActions />}
    >
      <NotificationsList />
    </ContentPage>
  );
}
