
import React, { useState, useMemo, useEffect } from 'react';
import { Todo, Priority, Category, SortOption } from './types';
import TodoInput from './components/TodoInput';
import TodoList from './components/TodoList';
import { ChevronDownIcon, SunIcon, MoonIcon, SettingsIcon, AnalyticsIcon } from './components/Icons';
import SettingsModal, { NotificationSettings } from './components/SettingsModal';
import AnalyticsModal, { AnalyticsData } from './components/AnalyticsModal';
import SortPicker from './components/SortPicker';

const App: React.FC = () => {
    const [tasks, setTasks] = useState<Todo[]>(() => {
        const savedTasks = localStorage.getItem('tasks');
        return savedTasks ? JSON.parse(savedTasks) : [];
    });
    const [categories, setCategories] = useState<Category[]>(() => {
        const savedCats = localStorage.getItem('categories');
        return savedCats ? JSON.parse(savedCats) : [
            { id: 'cat-1', name: 'Work' },
            { id: 'cat-2', name: 'Personal' },
            { id: 'cat-3', name: 'Learning' },
        ];
    });

    const [showCompleted, setShowCompleted] = useState(true);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
    const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
    const [sortOption, setSortOption] = useState<SortOption>('manual');
    
    const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(() => {
        const saved = localStorage.getItem('notificationSettings');
        return saved ? JSON.parse(saved) : { notifyOneDay: true, notifyOneHour: true };
    });

    useEffect(() => {
        localStorage.setItem('tasks', JSON.stringify(tasks));
    }, [tasks]);

    useEffect(() => {
        localStorage.setItem('categories', JSON.stringify(categories));
    }, [categories]);

    useEffect(() => {
        const root = window.document.documentElement;
        root.classList.remove(theme === 'light' ? 'dark' : 'light');
        root.classList.add(theme);
        localStorage.setItem('theme', theme);
    }, [theme]);

    useEffect(() => {
        localStorage.setItem('notificationSettings', JSON.stringify(notificationSettings));
    }, [notificationSettings]);

    useEffect(() => {
        const checkReminders = () => {
            if (Notification.permission !== 'granted') return;
            const now = Date.now();
            tasks.forEach(task => {
                if (task.completed || !task.reminder) return;
                const reminderTime = new Date(task.reminder).getTime();
                const oneHourBefore = reminderTime - 3600 * 1000;
                const oneDayBefore = reminderTime - 24 * 3600 * 1000;
                
                if (notificationSettings.notifyOneDay && now >= oneDayBefore && now < oneDayBefore + 60000 && !task.notificationsSent?.oneDay) {
                    new Notification('Task Reminder', { body: `Upcoming in 1 day: ${task.text}` });
                    setTasks(prev => prev.map(t => t.id === task.id ? {...t, notificationsSent: {...t.notificationsSent, oneDay: true}} : t));
                }
                if (notificationSettings.notifyOneHour && now >= oneHourBefore && now < oneHourBefore + 60000 && !task.notificationsSent?.oneHour) {
                    new Notification('Task Reminder', { body: `Upcoming in 1 hour: ${task.text}` });
                    setTasks(prev => prev.map(t => t.id === task.id ? {...t, notificationsSent: {...t.notificationsSent, oneHour: true}} : t));
                }
            });
        };
        const intervalId = setInterval(checkReminders, 60 * 1000);
        return () => clearInterval(intervalId);
    }, [notificationSettings, tasks]);

    const handleAddTask = (newTask: Omit<Todo, 'id' | 'completed' | 'createdAt' | 'order'>) => {
        const activeCount = tasks.filter(t => !t.completed).length;
        const task: Todo = {
            id: crypto.randomUUID(),
            completed: false,
            createdAt: Date.now(),
            notificationsSent: {},
            order: activeCount,
            ...newTask,
        };
        setTasks(prevTasks => [task, ...prevTasks]);
    };

    const handleToggleComplete = (id: string) => {
        setTasks(prevTasks =>
            prevTasks.map(task =>
                task.id === id ? { ...task, completed: !task.completed } : task
            )
        );
    };

    const handleDeleteTask = (id: string) => {
        setTasks(prevTasks => prevTasks.filter(task => task.id !== id));
    };

    const handleReorder = (draggedId: string, targetId: string) => {
        const active = tasks.filter(t => !t.completed).sort((a,b) => a.order - b.order);
        const others = tasks.filter(t => t.completed);

        const draggedIndex = active.findIndex(t => t.id === draggedId);
        const targetIndex = active.findIndex(t => t.id === targetId);

        if (draggedIndex === -1 || targetIndex === -1) return;

        const [draggedItem] = active.splice(draggedIndex, 1);
        active.splice(targetIndex, 0, draggedItem);
        
        const reorderedTasks = active.map((task, index) => ({ ...task, order: index }));
        setTasks([...reorderedTasks, ...others]);
    };

    const toggleTheme = () => setTheme(prev => (prev === 'light' ? 'dark' : 'light'));

    const { activeTasks, completedTasks, analyticsData } = useMemo(() => {
        let active = tasks.filter(t => !t.completed);
        const completed = tasks.filter(t => t.completed).sort((a, b) => b.createdAt - a.createdAt);

        const priorityValues: Record<Priority, number> = {
            [Priority.HIGH]: 3,
            [Priority.MEDIUM]: 2,
            [Priority.LOW]: 1,
            [Priority.NONE]: 0,
        };

        switch (sortOption) {
            case 'manual':
                active.sort((a, b) => a.order - b.order);
                break;
            case 'priority-desc':
                active.sort((a, b) => priorityValues[b.priority] - priorityValues[a.priority]);
                break;
            case 'priority-asc':
                active.sort((a, b) => priorityValues[a.priority] - priorityValues[b.priority]);
                break;
            case 'due-date':
                active.sort((a, b) => {
                    const dateA = a.reminder ? new Date(a.reminder).getTime() : Infinity;
                    const dateB = b.reminder ? new Date(b.reminder).getTime() : Infinity;
                    if (dateA === dateB) {
                        return priorityValues[b.priority] - priorityValues[a.priority]; // secondary sort by priority
                    }
                    return dateA - dateB;
                });
                break;
            case 'creation-date':
                active.sort((a, b) => b.createdAt - a.createdAt);
                break;
            default:
                active.sort((a, b) => a.order - b.order);
        }

        const categoryCounts: { [key: string]: number } = {};
        completed.forEach(task => {
            categoryCounts[task.category] = (categoryCounts[task.category] || 0) + 1;
        });

        const data: AnalyticsData['byCategory'] = categories.map(cat => ({
            categoryName: cat.name,
            count: categoryCounts[cat.id] || 0,
        })).filter(item => item.count > 0);

        return {
            activeTasks: active,
            completedTasks: completed,
            analyticsData: { totalCompleted: completed.length, byCategory: data },
        };
    }, [tasks, categories, sortOption]);

    return (
        <div className="min-h-screen bg-notion-bg dark:bg-notion-dark-bg font-sans text-notion-text dark:text-notion-dark-text transition-colors duration-300">
            <header className="sticky top-0 z-20 bg-notion-bg/90 dark:bg-notion-dark-bg/90 backdrop-blur-sm shadow-md dark:shadow-black/20">
                <div className="max-w-2xl mx-auto p-4 sm:px-8 sm:py-6 flex justify-between items-center">
                     <div>
                        <h1 className="text-3xl sm:text-4xl font-bold text-notion-text dark:text-notion-dark-text">My Tasks</h1>
                        <p className="text-notion-text-light dark:text-notion-dark-text-light text-sm sm:text-base mt-1">Organize, prioritize, and analyze your day.</p>
                    </div>
                    <div className="flex items-center gap-1 sm:gap-2">
                         <SortPicker value={sortOption} onChange={setSortOption} />
                         <button onClick={() => setIsAnalyticsOpen(true)} className="p-2 rounded-full hover:bg-notion-bg-darker dark:hover:bg-notion-dark-bg-darker" aria-label="Open analytics"><AnalyticsIcon className="h-5 w-5 sm:h-6 sm:w-6 text-notion-text-light"/></button>
                         <button onClick={() => setIsSettingsOpen(true)} className="p-2 rounded-full hover:bg-notion-bg-darker dark:hover:bg-notion-dark-bg-darker" aria-label="Open settings"><SettingsIcon className="h-5 w-5 sm:h-6 sm:w-6 text-notion-text-light"/></button>
                         <button onClick={toggleTheme} className="p-2 rounded-full hover:bg-notion-bg-darker dark:hover:bg-notion-dark-bg-darker" aria-label="Toggle theme">{theme === 'light' ? <MoonIcon className="h-5 w-5 sm:h-6 sm:w-6 text-notion-text-light"/> : <SunIcon className="h-5 w-5 sm:h-6 sm:w-6 text-yellow-400"/>}</button>
                    </div>
                </div>
            </header>

            <main className="max-w-2xl mx-auto p-4 sm:p-8 sm:pt-4 pb-32">
                <section>
                    <h2 className="text-xl font-semibold text-notion-text dark:text-notion-dark-text mb-2">To-do</h2>
                    {activeTasks.length > 0 ? (
                        <TodoList tasks={activeTasks} onToggleComplete={handleToggleComplete} onReorder={handleReorder} isDraggable={sortOption === 'manual'} />
                    ) : (
                         <div className="text-center p-10 bg-white/50 dark:bg-notion-dark-bg-darker/50 rounded-lg animate-fade-in">
                            <p className="text-notion-text-light dark:text-notion-dark-text-light">All tasks completed! 🎉</p>
                         </div>
                    )}
                </section>
                
                {completedTasks.length > 0 && (
                     <section className="mt-10">
                        <button className="w-full flex items-center justify-between text-lg font-semibold text-notion-text dark:text-notion-dark-text mb-2 p-1 rounded hover:bg-notion-bg-darker dark:hover:bg-notion-dark-bg-darker" onClick={() => setShowCompleted(!showCompleted)}>
                            <span>Completed ({completedTasks.length})</span>
                            <ChevronDownIcon className={`transition-transform duration-300 ${!showCompleted ? '-rotate-90' : ''}`} />
                        </button>
                        {showCompleted && <TodoList tasks={completedTasks} onToggleComplete={handleToggleComplete} onDeleteTask={handleDeleteTask} onReorder={()=>{}} isDraggable={false} />}
                    </section>
                )}
            </main>

             <div className="fixed bottom-0 left-0 right-0 z-30 pointer-events-none">
                <div className="max-w-2xl mx-auto p-4 pointer-events-auto">
                    <TodoInput onAddTask={handleAddTask} categories={categories} />
                </div>
            </div>

            <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} settings={notificationSettings} onSettingsChange={setNotificationSettings} categories={categories} setCategories={setCategories} />
            <AnalyticsModal isOpen={isAnalyticsOpen} onClose={() => setIsAnalyticsOpen(false)} data={analyticsData} />
        </div>
    );
};

export default App;
