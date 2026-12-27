"use client";

import { useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import { ListRowsSkeleton } from "@/components/common/PageSkeletons";
import {
  useGetConversationsQuery,
  useSendMessageMutation,
  useDeleteConversationMutation,
} from "@/redux/api/baseApi";
import {
  MessageSquare,
  Send,
  Users,
  Sparkles,
} from "lucide-react";
import { UimClock } from "@/components/icons/UimClockIcon";
import { IcTwotoneDelete } from "@/components/icons/TrashDuoIcon";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { MetricCard } from "@/components/common/MetricCard";
import { DashboardBanner } from "@/components/common/DashboardBanner";
import { FormDialog } from "@/components/common/FormDialog";

export default function CommunicationModule() {
  const { activeTenantId, activeTenantName, activeRole, user } = useAppSelector((state) => state.auth);

  const { data: convResponse, isLoading, refetch } = useGetConversationsQuery({
    tenantId: activeTenantId,
  });

  const [sendMessage, { isLoading: isSending }] = useSendMessageMutation();
  const [deleteConversation, { isLoading: isDeletingThread }] =
    useDeleteConversationMutation();

  const [messageText, setMessageText] = useState("");
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [newChatTitle, setNewChatTitle] = useState("");
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [deletingConv, setDeletingConv] = useState<any | null>(null);
  const [feedback, setFeedback] = useState("");

  const conversations = convResponse?.data || [];
  const activeConversation = conversations.find((c: any) => c.id === selectedConvId) || conversations[0];

  const formatMessageTime = (dateValue?: string | Date | null) => {
    if (!dateValue) return "Just now";
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return "Just now";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;

    try {
      const res = await sendMessage({
        conversationId: activeConversation?.id,
        senderId: user?.id,
        content: messageText.trim(),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setMessageText("");
        refetch();
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to deliver message.");
    }
  };

  const handleStartChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChatTitle.trim() || !messageText.trim()) return;

    try {
      const res = await sendMessage({
        title: newChatTitle,
        senderId: user?.id,
        content: messageText.trim(),
        tenantId: activeTenantId || "ideal-school",
      }).unwrap();

      if (res?.success) {
        setNewChatTitle("");
        setMessageText("");
        setShowNewChatModal(false);
        refetch();
      }
    } catch (err: any) {
      setFeedback(err?.data?.message || "Failed to start conversation.");
    }
  };

  const handleConfirmDeleteThread = async () => {
    if (!deletingConv) return;
    try {
      const res = await deleteConversation({ id: deletingConv.id }).unwrap();
      if (res?.success) {
        if (selectedConvId === deletingConv.id) {
          setSelectedConvId(null);
        }
        setDeletingConv(null);
        refetch();
      }
    } catch {
      setDeletingConv(null);
    }
  };

  return (
    <div className="space-y-6">
      <DashboardBanner
        badgeText="Community & Dialogue"
        title="Teacher-Parent-Student Messaging Hub"
        description={`Direct consultation channels and academic inquiries between teachers, guardians, and administration for ${activeTenantName}.`}
        buttonText="Start Consultation"
        onButtonClick={() => setShowNewChatModal(true)}
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Active Channels"
          value={conversations.length.toString()}
          description="Inquiry & counseling threads"
          icon={MessageSquare}
        />
        <MetricCard
          title="Live Stakeholders"
          value="Online"
          description="Faculty & parent directory"
          icon={Users}
        />
        <MetricCard
          title="Response Latency"
          value="< 2 Hours"
          description="Average response time"
          icon={UimClock}
        />
        <MetricCard
          title="Communication SLA"
          value="100% Secure"
          description="Encrypted campus messaging"
          icon={Sparkles}
        />
      </div>

      {/* Chat Window */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[550px]">
        {/* Left: Conversation Channels List */}
        <Card className="rounded-xl border border-border bg-card shadow-xs flex flex-col overflow-hidden">
          <div className="p-3 border-b border-border bg-muted/30">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">Conversations</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowNewChatModal(true)}
                className="h-7 px-2 text-[11px] text-primary"
              >
                + New Thread
              </Button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-border/50">
            {isLoading ? (
              <ListRowsSkeleton count={5} />
            ) : conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground space-y-2">
                <p>No conversation threads yet.</p>
                <Button
                  size="sm"
                  onClick={() => setShowNewChatModal(true)}
                  className="h-8 text-xs"
                >
                  Start First Inquiry
                </Button>
              </div>
            ) : (
              conversations.map((c: any) => {
                const isSelected = activeConversation?.id === c.id;
                const lastMsg = c.messages?.[c.messages.length - 1];
                return (
                  <div
                    key={c.id}
                    onClick={() => setSelectedConvId(c.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedConvId(c.id);
                      }
                    }}
                    className={`group w-full p-3 text-left transition-all cursor-pointer flex items-start justify-between gap-2 ${
                      isSelected ? "bg-primary/10 border-l-2 border-primary" : "hover:bg-muted/40"
                    }`}
                  >
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground truncate">{c.title}</span>
                        <span className="text-[10px] text-muted-foreground shrink-0">
                          {formatMessageTime(c.updatedAt || c.createdAt)}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground line-clamp-1">
                        {lastMsg ? `${lastMsg.sender?.name}: ${lastMsg.content}` : "No messages yet"}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      title="Delete thread"
                      aria-label={`Delete thread ${c.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeletingConv(c);
                      }}
                      className="h-7 w-7 rounded-lg bg-destructive/10 text-destructive border border-destructive/20 hover:bg-destructive/20 opacity-85 group-hover:opacity-100 shrink-0 cursor-pointer"
                    >
                      <IcTwotoneDelete className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </Card>

        {/* Right: Message Stream & Input */}
        <Card className="md:col-span-2 rounded-xl border border-border bg-card shadow-xs flex flex-col overflow-hidden">
          {activeConversation ? (
            <>
              {/* Thread Header */}
              <div className="p-3.5 border-b border-border bg-muted/30 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-foreground truncate">{activeConversation.title}</h3>
                  <p className="text-[10px] text-muted-foreground truncate">
                    Participants: {(activeConversation.members || activeConversation.participants)?.map((p: any) => p.user?.name).filter(Boolean).join(", ") || "School Stakeholders"}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="outline" className="text-[10px] text-primary bg-primary/5">
                    Direct Channel
                  </Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setDeletingConv(activeConversation)}
                    title="Delete consultation thread"
                    className="h-7.5 px-2.5 text-[11px] font-semibold rounded-lg border-destructive/25 bg-destructive/8 text-destructive hover:bg-destructive/15 cursor-pointer gap-1"
                  >
                    <IcTwotoneDelete className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </div>

              {/* Message Feed */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-background/50">
                {(!activeConversation.messages || activeConversation.messages.length === 0) ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-xs text-muted-foreground space-y-2">
                    <MessageSquare className="h-8 w-8 text-muted-foreground/40" />
                    <p>No messages yet in this consultation thread. Type below to respond.</p>
                  </div>
                ) : (
                  activeConversation.messages.map((m: any) => {
                    const isMe = m.senderId === user?.id || m.sender?.role === activeRole;
                    const senderName = m.sender?.name || "Participant";
                    const senderInitials = senderName.slice(0, 2).toUpperCase();
                    return (
                      <div
                        key={m.id}
                        className={`flex items-end gap-2 ${isMe ? "flex-row-reverse" : "flex-row"}`}
                      >
                        <Avatar className="h-7 w-7 border border-border shrink-0">
                          {m.sender?.avatarUrl && (
                            <AvatarImage src={m.sender.avatarUrl} alt={senderName} />
                          )}
                          <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-bold">
                            {senderInitials}
                          </AvatarFallback>
                        </Avatar>
                        <div className={`flex flex-col ${isMe ? "items-end" : "items-start"} max-w-[75%]`}>
                          <span className="text-[10px] text-muted-foreground px-1 pb-0.5">
                            {senderName} ({m.sender?.role || "USER"})
                          </span>
                          <div
                            className={`p-3 rounded-xl text-xs leading-relaxed ${
                              isMe
                                ? "bg-primary text-primary-foreground rounded-br-none"
                                : "bg-muted border border-border text-foreground rounded-bl-none"
                            }`}
                          >
                            {m.content}
                          </div>
                          <span className="text-[9px] text-muted-foreground px-1 pt-0.5">
                            {formatMessageTime(m.createdAt || m.sentAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Message Input Box */}
              <form onSubmit={handleSend} className="p-3 border-t border-border bg-card flex items-center gap-2">
                <Input
                  placeholder="Type an official consultation response..."
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  className="h-9 rounded-lg text-xs flex-1"
                />
                <Button
                  type="submit"
                  disabled={isSending || !messageText.trim()}
                  className="h-9 px-3.5 text-xs rounded-lg cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  <Send className="h-3.5 w-3.5 mr-1" />
                  Send
                </Button>
              </form>
            </>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
              Select or initiate a conversation thread.
            </div>
          )}
        </Card>
      </div>

      {/* New Consultation Modal */}
      <FormDialog
        open={showNewChatModal}
        onOpenChange={setShowNewChatModal}
        title="Start Academic Consultation Thread"
        description="Initiate a direct channel with teachers, parents, or academic faculty."
        icon={MessageSquare}
        maxWidth="md"
      >
        <form onSubmit={handleStartChat} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Inquiry Subject / Topic *</Label>
            <Input
              placeholder="e.g. Mathematics Mid-Term Progress Discussion"
              value={newChatTitle}
              onChange={(e) => setNewChatTitle(e.target.value)}
              className="h-9 rounded-lg text-xs"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Initial Message *</Label>
            <Textarea
              rows={4}
              placeholder="Describe your inquiry or academic matter..."
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowNewChatModal(false)}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSending}
              className="h-9 rounded-lg px-3.5 text-xs font-medium cursor-pointer bg-primary text-primary-foreground hover:bg-primary/90"
            >
              Create Channel
            </Button>
          </div>
        </form>
      </FormDialog>

      {/* Delete Conversation Thread Confirmation Dialog */}
      <FormDialog
        open={Boolean(deletingConv)}
        onOpenChange={(open) => !open && setDeletingConv(null)}
        title="Delete Consultation Thread"
        description="This permanently removes this conversation thread and all of its messages."
        icon={IcTwotoneDelete}
        badgeText="Destructive Action"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl border border-destructive/25 bg-destructive/5 text-xs space-y-1">
            <p className="font-semibold text-foreground">{deletingConv?.title}</p>
            <p className="text-[11px] text-muted-foreground">
              {deletingConv?.messages?.length || 0} message(s) in thread
            </p>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/80">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setDeletingConv(null)}
              className="h-8.5 rounded-xl text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeletingThread}
              onClick={handleConfirmDeleteThread}
              className="h-8.5 rounded-xl text-xs cursor-pointer"
            >
              {isDeletingThread ? "Deleting..." : "Confirm Delete"}
            </Button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
