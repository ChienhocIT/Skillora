package com.example.skillora_platform.chat.repository;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import com.example.skillora_platform.chat.entity.ChatMessage;
import com.example.skillora_platform.chat.entity.ChatRole;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    Page<ChatMessage> findByConversationIdOrderByCreatedAtAsc(Long conversationId, Pageable pageable);

    long countByConversationUserIdAndRoleAndCreatedAtAfter(Long userId, ChatRole role, LocalDateTime after);

    List<ChatMessage> findTop12ByConversationIdOrderByCreatedAtDesc(Long conversationId);
}
