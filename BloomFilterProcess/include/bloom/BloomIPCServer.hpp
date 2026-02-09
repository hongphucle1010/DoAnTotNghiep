#pragma once

#include "bloom/dispatch/BloomRequest.hpp"
#include <memory>

class BloomRequestHandler;
class BloomRequestDispatcher;
class ICommand;

/**
 * Invoker in the Command pattern.
 * Receives requests, dispatches to commands, and executes them.
 * gRPC layer will convert protobuf messages to BloomRequest,
 * then call handleRequest().
 */
class BloomIPCServer {
public:
    BloomIPCServer();
    ~BloomIPCServer();

    void start();
    void run();
    void stop();

    /// Dispatches request to command and executes. Entry point for gRPC.
    void handleRequest(const BloomRequest& request);

    /// Executes a command directly. For use when command is already built.
    void executeCommand(std::unique_ptr<ICommand> cmd);

private:
    bool running_{false};
    std::unique_ptr<BloomRequestHandler> handler_;
    std::unique_ptr<BloomRequestDispatcher> dispatcher_;
};
