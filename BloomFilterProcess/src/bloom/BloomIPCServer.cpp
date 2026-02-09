#include "bloom/BloomIPCServer.hpp"
#include "bloom/dispatch/BloomRequestDispatcher.hpp"
#include "bloom/handler/BloomRequestHandler.hpp"

#include <iostream>
#include <memory>
#include <thread>
#include <chrono>

BloomIPCServer::BloomIPCServer()
    : handler_(std::make_unique<BloomRequestHandler>(nullptr)),
      dispatcher_(std::make_unique<BloomRequestDispatcher>()) {}

BloomIPCServer::~BloomIPCServer() = default;

void BloomIPCServer::start() {
    running_ = true;
    std::cout << "[BloomIPCServer] started\n";
}

void BloomIPCServer::run() {
    std::cout << "[BloomIPCServer] running...\n";

    // Simulate request via dispatch (gRPC will call handleRequest similarly)
    BloomRequest req;
    req.op = BloomRequest::Op::Add;
    req.item = "demo-item";
    handleRequest(req);

    while (running_) {
        std::this_thread::sleep_for(std::chrono::seconds(1));
    }
}

void BloomIPCServer::handleRequest(const BloomRequest& request) {
    auto cmd = dispatcher_->dispatch(request);
    executeCommand(std::move(cmd));
}

void BloomIPCServer::stop() {
    running_ = false;
    std::cout << "[BloomIPCServer] stopped\n";
}

void BloomIPCServer::executeCommand(std::unique_ptr<ICommand> cmd) {
    if (cmd) {
        cmd->execute(*handler_);
    }
}
