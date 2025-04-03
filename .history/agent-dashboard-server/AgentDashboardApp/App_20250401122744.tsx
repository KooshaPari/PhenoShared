import React, {useEffect, useState} from 'react';
import {
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useColorScheme,
  View,
  FlatList,
  ActivityIndicator,
} from 'react-native';

import {
  Colors,
} from 'react-native/Libraries/NewAppScreen';

// Define the structure of the agent data we expect from the API
interface Agent {
  id: string;
  name: string;
  role?: string;
  status?: "online" | "offline" | "busy" | "idle";
  // Add other fields as needed later
}

// Define the structure of the full API response
interface DashboardData {
    agents: Agent[];
    // Add threads, workflows etc. later
}

const API_ENDPOINT = 'http://localhost:3000/api/dashboard-data'; // Assuming dashboard server runs on port 3000

function App(): React.JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);

  const backgroundStyle = {
    backgroundColor: isDarkMode ? Colors.darker : Colors.lighter,
    flex: 1,
  };

  const fetchData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(API_ENDPOINT);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data: DashboardData = await response.json();
      setAgents(data.agents || []); // Update state with fetched agents
    } catch (e: any) {
      console.error('Error fetching dashboard data:', e);
      setError(`Failed to load data: ${e.message}`);
      setAgents([]); // Clear agents on error
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData(); // Fetch data on initial mount
    // Optional: Set up polling interval if needed
    // const intervalId = setInterval(fetchData, 5000); // Refresh every 5 seconds
    // return () => clearInterval(intervalId); // Cleanup interval on unmount
  }, []);

  const renderAgentItem = ({item}: {item: Agent}) => (
    <View style={styles.itemContainer}>
      <View style={[styles.statusIndicator, styles[`status_${item.status || 'offline'}`]]} />
      <View>
         <Text style={styles.itemTitle}>{item.name || item.id}</Text>
         <Text style={styles.itemSubtitle}>Role: {item.role || 'N/A'} | Status: {item.status || 'offline'}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={backgroundStyle}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={backgroundStyle.backgroundColor}
      />
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Agent Dashboard (App)</Text>
      </View>
      <View style={styles.contentContainer}>
        {isLoading ? (
          <ActivityIndicator size="large" color="#0056b3" />
        ) : error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : (
          <>
            <Text style={styles.sectionTitle}>Agents</Text>
            <FlatList
              data={agents}
              renderItem={renderAgentItem}
              keyExtractor={item => item.id}
              ListEmptyComponent={<Text style={styles.emptyText}>No agents found.</Text>}
            />
            {/* Add sections for Threads, Workflows, etc. later */}
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#ccc',
    backgroundColor: '#f8f8f8', // Light background for header
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  contentContainer: {
    flex: 1,
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 10,
    color: '#0056b3',
  },
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  statusIndicator: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  status_online: { backgroundColor: '#28a745' },
  status_offline: { backgroundColor: '#6c757d' },
  status_busy: { backgroundColor: '#ffc107' },
  status_idle: { backgroundColor: '#17a2b8' },
  itemTitle: {
    fontSize: 16,
    fontWeight: '500',
  },
  itemSubtitle: {
      fontSize: 12,
      color: '#666',
  },
  errorText: {
    color: 'red',
    textAlign: 'center',
    marginTop: 20,
  },
  emptyText: {
      textAlign: 'center',
      marginTop: 20,
      color: '#888',
  }
});

export default App;
