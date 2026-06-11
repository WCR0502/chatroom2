"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const net = __importStar(require("net"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const clients = new Map();
// 用户数据文件路径
const USER_FILE = path.join(__dirname, 'users.json');
function loadUsers() {
    try {
        if (fs.existsSync(USER_FILE)) {
            const data = fs.readFileSync(USER_FILE, 'utf-8');
            return JSON.parse(data);
        }
    }
    catch (err) {
        console.error('读取用户文件失败:', err);
    }
    return {};
}
function saveUsers(users) {
    fs.writeFileSync(USER_FILE, JSON.stringify(users, null, 2), 'utf-8');
}
// 初始化用户数据
const users = loadUsers();
// ============ 服务器 ============
const server = net.createServer((socket) => {
    let username = '';
    let loggedIn = false; // 是否已登录
    console.log(`新连接来自 ${socket.remoteAddress}:${socket.remotePort}`);
    // 显示欢迎和命令提示
    showWelcome(socket);
    socket.on('data', (data) => {
        const message = data.toString().trim();
        if (!message)
            return;
        // ====== 未登录状态 ======
        if (!socket.__loggedIn) {
            handleUnauthenticated(socket, message);
            return;
        }
        // ====== 已登录，正常聊天 ======
        handleChat(socket, message);
    });
    // ====== 断开连接 ======
    socket.on('end', () => {
        if (username && loggedIn) {
            console.log(`${username} 离开了聊天室`);
            broadcast(`系统: ${username} 离开了聊天室`, socket);
            clients.delete(socket);
        }
    });
    socket.on('error', (err) => {
        console.error(`连接出错:`, err.message);
        if (username && loggedIn) {
            broadcast(`系统: ${username} 异常断开了连接`, socket);
        }
        clients.delete(socket);
    });
});
// ============ 未登录处理 ============
function handleUnauthenticated(socket, message) {
    // 注册
    if (message.startsWith('/register ')) {
        const parts = message.slice(10).split(' ');
        const newName = parts[0];
        const password = parts.slice(1).join(' ');
        if (!newName || !password) {
            socket.write('系统: 用法：/register 用户名 密码\n');
            return;
        }
        if (newName.startsWith('/')) {
            socket.write('系统: 用户名不能以 / 开头\n');
            return;
        }
        if (users[newName]) {
            socket.write('系统: 该用户名已被注册\n');
            return;
        }
        users[newName] = { password };
        saveUsers(users);
        socket.write(`系统: 注册成功！请用 /login ${newName} 你的密码 来登录\n`);
        return;
    }
    // 登录
    if (message.startsWith('/login ')) {
        const parts = message.slice(7).split(' ');
        const loginName = parts[0];
        const password = parts.slice(1).join(' ');
        if (!loginName || !password) {
            socket.write('系统: 用法：/login 用户名 密码\n');
            return;
        }
        const user = users[loginName];
        if (!user) {
            socket.write('系统: 该用户不存在\n');
            return;
        }
        if (user.password !== password) {
            socket.write('系统: 密码错误\n');
            return;
        }
        // 检查是否已在线
        if ([...clients.values()].includes(loginName)) {
            socket.write('系统: 该账号已在其他地方登录\n');
            return;
        }
        // 登录成功
        socket.__username = loginName;
        socket.__loggedIn = true;
        clients.set(socket, loginName);
        socket.write(`系统: 登录成功！欢迎回来，${loginName}！\n`);
        socket.write('系统: 输入 /help 查看可用命令\n');
        console.log(`${loginName} 登录了`);
        broadcast(`系统: ${loginName} 上线了`, socket);
        return;
    }
    // 帮助
    if (message === '/help') {
        socket.write('系统: 未登录状态下可用命令：\n');
        socket.write('  /register 用户名 密码  - 注册新账号\n');
        socket.write('  /login 用户名 密码     - 登录\n');
        socket.write('  /help                   - 显示帮助\n');
        return;
    }
    // 其他
    socket.write('系统: 请先登录或注册。输入 /help 查看帮助\n');
}
// ============ 已登录聊天处理 ============
function handleChat(socket, message) {
    const username = socket.__username;
    // 在线用户列表
    if (message === '/list' || message === '/users') {
        const userList = [...clients.values()].join('、');
        socket.write(`系统: 当前在线用户（${clients.size}人）：${userList}\n`);
        return;
    }
    // 帮助
    if (message === '/help') {
        socket.write('系统: 可用命令：\n');
        socket.write('  /list 或 /users         - 查看在线用户\n');
        socket.write('  /msg 用户名 消息内容    - 私聊某人\n');
        socket.write('  /help                   - 显示帮助\n');
        return;
    }
    // 私聊
    if (message.startsWith('/msg ')) {
        const parts = message.slice(5).split(' ');
        const targetName = parts[0];
        const privateMsg = parts.slice(1).join(' ');
        if (!privateMsg) {
            socket.write('系统: 用法：/msg 用户名 消息内容\n');
            return;
        }
        if (targetName === username) {
            socket.write('系统: 不能私聊自己\n');
            return;
        }
        for (const [client, name] of clients) {
            if (name === targetName) {
                client.write(`${username}(私聊): ${privateMsg}\n`);
                socket.write(`你对 ${targetName} 说: ${privateMsg}\n`);
                return;
            }
        }
        socket.write(`系统: 用户 ${targetName} 不在线\n`);
        return;
    }
    // 正常聊天
    console.log(`${username}: ${message}`);
    broadcast(`${username}: ${message}`, socket);
}
// ============ 工具函数 ============
function showWelcome(socket) {
    socket.write('========================================\n');
    socket.write('        欢迎来到 TypeChat 聊天室\n');
    socket.write('========================================\n');
    socket.write('请先登录或注册：\n');
    socket.write('  /register 用户名 密码  - 注册\n');
    socket.write('  /login 用户名 密码     - 登录\n');
    socket.write('========================================\n');
}
function broadcast(message, sender) {
    clients.forEach((name, client) => {
        if (client !== sender) {
            client.write(`${message}\n`);
        }
    });
}
// ============ 启动 ============
const PORT = 9000;
server.listen(PORT, () => {
    console.log(`聊天室服务器已启动，监听端口 ${PORT}`);
});
