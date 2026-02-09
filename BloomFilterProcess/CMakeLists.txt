cmake_minimum_required(VERSION 3.16)
project(BloomFilterProcess)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_executable(bloom-ipc
    src/main.cpp
    src/bloom/BloomIPCServer.cpp
    src/bloom/command/BloomCommands.cpp
    src/bloom/dispatch/BloomRequestDispatcher.cpp
    src/bloom/handler/BloomRequestHandler.cpp
)

target_include_directories(bloom-ipc
    PRIVATE
        ${CMAKE_SOURCE_DIR}/include
)
