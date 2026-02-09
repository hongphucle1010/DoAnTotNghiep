#pragma once

#include "bloom/command/ICommand.hpp"
#include <string>

class AddCommand : public ICommand {
public:
    explicit AddCommand(std::string item);
    void execute(BloomRequestHandler& receiver) override;

private:
    std::string item_;
};

class RemoveCommand : public ICommand {
public:
    explicit RemoveCommand(std::string item);
    void execute(BloomRequestHandler& receiver) override;

private:
    std::string item_;
};

class MightContainCommand : public ICommand {
public:
    explicit MightContainCommand(std::string item);
    void execute(BloomRequestHandler& receiver) override;
    CommandResult getResult() const override;

private:
    std::string item_;
    bool result_{false};
};

class PointQueryCommand : public ICommand {
public:
    explicit PointQueryCommand(std::string key);
    void execute(BloomRequestHandler& receiver) override;
    CommandResult getResult() const override;

private:
    std::string key_;
    std::vector<Pointer> result_;
};

class RangeQueryCommand : public ICommand {
public:
    RangeQueryCommand(std::string from, std::string to);
    void execute(BloomRequestHandler& receiver) override;
    CommandResult getResult() const override;

private:
    std::string from_;
    std::string to_;
    std::vector<Pointer> result_;
};
