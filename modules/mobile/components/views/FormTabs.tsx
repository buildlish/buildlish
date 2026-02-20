import React, { useRef, useEffect } from 'react'
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native'

interface FormTabsProps {
  tabs: string[]
  activeTab: string
  onTabChange: (tab: string) => void
}

export function FormTabs({ tabs, activeTab, onTabChange }: FormTabsProps) {
  const scrollRef = useRef<ScrollView>(null)

  return (
    <View style={st.container}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={st.scrollContent}
      >
        {tabs.map((tab) => {
          const active = tab === activeTab
          return (
            <Pressable
              key={tab}
              style={[st.tab, active && st.tabActive]}
              onPress={() => onTabChange(tab)}
            >
              <Text style={[st.tabText, active && st.tabTextActive]}>
                {tab}
              </Text>
            </Pressable>
          )
        })}
      </ScrollView>
    </View>
  )
}

const st = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    marginBottom: 16,
  },
  scrollContent: {
    paddingHorizontal: 0,
    gap: 0,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: '#3b82f6',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6b7280',
  },
  tabTextActive: {
    color: '#3b82f6',
    fontWeight: '600',
  },
})
