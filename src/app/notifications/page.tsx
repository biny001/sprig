import type { Metadata } from "next";
import { NotificationIcon } from "@/components/icons/shell-icons";
import { NotificationsActions, NotificationsList } from "@/components/notifications/notifications-view";
import { ContentPage } from "@/components/shell/content-page";

export const metadata: Metadata = { title: "Notifications" };

// Role-dependent content (guest prompt vs list) renders on the client from useViewer(), and the live list is read in the
// browser with the viewer's own session (RLS), so this route stays static. Author: likes and comments on their posts.
// Reader: new posts and notes from the author.
export default function NotificationsPage() {
  return (
    <ContentPage
      title="Notifications"
      description="New posts, comments and likes"
      icon={<NotificationIcon className="h-[22px] w-[22px]" strokeWidth={2} />}
      actions={<NotificationsActions />}
    >
      <NotificationsList />
    </ContentPage>
  );
}
