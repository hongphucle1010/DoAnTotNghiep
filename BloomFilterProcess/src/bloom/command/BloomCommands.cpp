#include "bloom/command/BloomCommands.hpp"
#include "bloom/handler/BloomRequestHandler.hpp"

AddCommand::AddCommand(std::string item) : item_(std::move(item)) {}

void AddCommand::execute(BloomRequestHandler& receiver) {
    receiver.add(item_);
}

RemoveCommand::RemoveCommand(std::string item) : item_(std::move(item)) {}

void RemoveCommand::execute(BloomRequestHandler& receiver) {
    receiver.remove(item_);
}

MightContainCommand::MightContainCommand(std::string item)
    : item_(std::move(item)) {}

void MightContainCommand::execute(BloomRequestHandler& receiver) {
    result_ = receiver.mightContain(item_);
}

CommandResult MightContainCommand::getResult() const {
    return result_;
}

PointQueryCommand::PointQueryCommand(std::string key) : key_(std::move(key)) {}

void PointQueryCommand::execute(BloomRequestHandler& receiver) {
    result_ = receiver.pointQuery(key_);
}

CommandResult PointQueryCommand::getResult() const {
    return result_;
}

RangeQueryCommand::RangeQueryCommand(std::string from, std::string to)
    : from_(std::move(from)), to_(std::move(to)) {}

void RangeQueryCommand::execute(BloomRequestHandler& receiver) {
    result_ = receiver.rangeQuery(from_, to_);
}

CommandResult RangeQueryCommand::getResult() const {
    return result_;
}
